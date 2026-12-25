import {
  addDoc,
  arrayRemove,
  arrayUnion,
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { POLISH_AND_EU_GRANTS } from '../data/academicCatalog';
import { circleFacts, readPage } from './circlePage';
import { FILE_PART_BYTES, FILE_PARTS, FILE_SLOTS, newProfilePage, partsOf, readProfilePage } from './profilePage';
import { daysFromToday, isGrantOpen, isoDate, sortGrants } from './dates';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AuditLog,
  CircleApplication,
  CircleRoleRequest,
  CirclePage,
  CirclePageContent,
  DeaneryReport,
  PodcastEpisode,
  PodcastSubscription,
  PresentationDeck,
  ProfileFile,
  ProfilePage,
  ProfileSlot,
  ProjectExpense,
  Publication,
  PushNotification,
  ResearchProject,
  ResourceReservation,
  ScientificCircle,
  StnMember,
  StnRequest,
  StnRole,
  UserPrivatePII,
  UserProfile,
} from '../types';
import { t } from './i18n';

function clip(value: string, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

export async function recordAuditLog(
  actorId: string,
  action: string,
  resourceType: string,
  details: string
) {
  const path = 'auditLogs';
  try {
    await addDoc(collection(db, path), {
      actorId,
      action: clip(action, 100),
      resourceType: clip(resourceType, 80),
      details: clip(details, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function sendSmartNotification(
  userId: string,
  title: string,
  body: string,
  category: PushNotification['category'],
  priority: PushNotification['priority'] = 'normal'
) {
  const path = 'notifications';
  try {
    await addDoc(collection(db, path), {
      userId,
      title: clip(title, 140),
      body: clip(body, 500),
      category,
      priority,
      read: false,
      createdAt: serverTimestamp(),
    });

  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body, icon: '/pwa-192x192.png', tag: `akademia-${category}` };
  try {
    // Chrome on Android only shows notifications through the service worker.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch (err) {
    console.warn('Nie udało się pokazać powiadomienia:', err);
  }
}

/**
 * XP and the confirmation that follow a saved item. The item is already in the
 * database, so a failure here must not be reported as a failed save: people
 * would send the form again and create a duplicate.
 */
async function afterSave(...steps: Promise<unknown>[]) {
  for (const result of await Promise.allSettled(steps)) {
    if (result.status === 'rejected') console.warn('Zapisano bez XP lub powiadomienia:', result.reason);
  }
}

export async function awardUserXP(uid: string, deltaXp: number) {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return;
    const data = snap.data() as UserProfile;
    const nextXp = Math.min(1000000, Math.max(0, (data.xp || 0) + deltaXp));
    const nextLevel = Math.min(100, Math.max(1, Math.floor(nextXp / 250) + 1));
    const badgesCount = Math.min(
      6,
      [100, 250, 400, 600, 800, 1200].filter((threshold) => nextXp >= threshold).length
    );
    await updateDoc(doc(db, 'users', uid), {
      xp: nextXp,
      level: nextLevel,
      badgesCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Scientific Circles ---
export async function listCircles(): Promise<ScientificCircle[]> {
  const path = 'circles';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['active', 'pending']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScientificCircle, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCircle(
  ownerId: string,
  payload: {
    name: string;
    acronym: string;
    faculty: string;
    supervisor: string;
    description: string;
    annualBudgetPln: number;
    recruitmentOpen: boolean;
  },
  approved: boolean
) {
  const path = 'circles';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId,
      name: clip(payload.name, 140),
      acronym: clip(payload.acronym, 20),
      faculty: clip(payload.faculty, 120),
      supervisor: clip(payload.supervisor, 100),
      description: clip(payload.description, 1000),
      // Someone else has to confirm that the circle is real.
      status: approved ? 'active' : 'pending',
      annualBudgetPln: Math.max(0, Number(payload.annualBudgetPln) || 0),
      spentPln: 0,
      membersCount: 1,
      recruitmentOpen: Boolean(payload.recruitmentOpen),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(
      awardUserXP(ownerId, 60),
      sendSmartNotification(
        ownerId,
        t('Utworzono konto koła {0}', clip(payload.acronym, 20)),
        approved
          ? t('Koło „{0}” zostało zarejestrowane i jest gotowe na nabór członków.', clip(payload.name, 100))
          : t('Konto koła „{0}” czeka na zatwierdzenie przez STN. Stronę wizytówkę możesz przygotować już teraz.', clip(payload.name, 100)),
        'circle'
      )
    );
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function setCircleStatus(actorId: string, circle: ScientificCircle, status: ScientificCircle['status']) {
  const path = `circles/${circle.id}`;
  try {
    await updateDoc(doc(db, 'circles', circle.id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  await afterSave(
    recordAuditLog(actorId, 'CIRCLE_STATUS_CHANGED', 'circles', `${circle.acronym}: ${circle.status} → ${status}`),
    ...(circle.status === 'pending' && status === 'active'
      ? [
          sendSmartNotification(
            circle.ownerId,
            t('Konto koła {0} jest zatwierdzone', circle.acronym),
            t('Możesz przyjmować członków i opublikować stronę wizytówkę koła.'),
            'circle'
          ),
        ]
      : [])
  );
}

export async function setCircleRecruitment(circle: ScientificCircle, recruitmentOpen: boolean) {
  const path = `circles/${circle.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'circles', circle.id), { recruitmentOpen, updatedAt: serverTimestamp() });
    // Visitors of the public page see the same answer.
    if (circle.pageSlug) {
      batch.update(doc(db, 'circlePages', circle.pageSlug), { recruitmentOpen, updatedAt: serverTimestamp() });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Only the circle's owner or an administrator may do this. */
export async function updateCircleDetails(
  circle: ScientificCircle,
  details: Pick<ScientificCircle, 'name' | 'acronym' | 'faculty' | 'supervisor'>
) {
  const path = `circles/${circle.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'circles', circle.id), { ...details, updatedAt: serverTimestamp() });
    // The public page keeps its own copy, because visitors cannot read the account.
    if (circle.pageSlug) {
      batch.update(doc(db, 'circlePages', circle.pageSlug), { ...details, updatedAt: serverTimestamp() });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Only the circle's owner or an administrator may do this. */
export async function setCircleManager(circleId: string, uid: string, isManager: boolean) {
  const path = `circles/${circleId}`;
  try {
    await updateDoc(doc(db, 'circles', circleId), {
      managerIds: isManager ? arrayUnion(uid) : arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Public pages of circles ---

/** Null also when the page exists but is not public: the rules do not tell the two apart. */
export async function getCirclePage(slug: string): Promise<CirclePage | null> {
  try {
    const snap = await getDoc(doc(db, 'circlePages', slug));
    return snap.exists() ? readPage(slug, snap.data()) : null;
  } catch (err) {
    if ((err as { code?: string }).code === 'permission-denied') return null;
    handleFirestoreError(err, OperationType.GET, `circlePages/${slug}`);
  }
}

/** Whether another circle already uses this address. */
export async function isPageAddressTaken(slug: string, circleId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'circlePages', slug));
    return snap.exists() && snap.data().circleId !== circleId;
  } catch (err) {
    // Somebody else's unpublished page: it exists, but we may not read it.
    if ((err as { code?: string }).code === 'permission-denied') return true;
    handleFirestoreError(err, OperationType.GET, `circlePages/${slug}`);
  }
}

/** Saves the page and its address together, so a circle never has two pages. */
export async function saveCirclePage(
  circle: ScientificCircle,
  slug: string,
  content: CirclePageContent,
  published: boolean
) {
  const path = `circlePages/${slug}`;
  const now = serverTimestamp();
  const page = { ...content, ...circleFacts(circle), circleId: circle.id, updatedAt: now };
  try {
    const batch = writeBatch(db);
    if (circle.pageSlug === slug) {
      batch.update(doc(db, 'circlePages', slug), page);
    } else {
      batch.set(doc(db, 'circlePages', slug), { ...page, createdAt: now });
      if (circle.pageSlug) batch.delete(doc(db, 'circlePages', circle.pageSlug));
    }
    batch.update(doc(db, 'circles', circle.id), { pageSlug: slug, pagePublished: published, updatedAt: now });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function addCircleMember(circleId: string) {
  const path = `circles/${circleId}`;
  try {
    await updateDoc(doc(db, 'circles', circleId), {
      membersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitCircleApplication(
  circleId: string,
  applicantId: string,
  payload: { applicantName: string; faculty: string; motivation: string; skills: string }
) {
  const path = `circles/${circleId}/applications`;
  try {
    await addDoc(collection(db, 'circles', circleId, 'applications'), {
      circleId,
      applicantId,
      applicantName: clip(payload.applicantName, 100),
      faculty: clip(payload.faculty, 120),
      motivation: clip(payload.motivation, 800),
      skills: clip(payload.skills, 300),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(
      awardUserXP(applicantId, 30),
      sendSmartNotification(
        applicantId,
        t('Wysłano zgłoszenie rekrutacyjne'),
        t('Twoje zgłoszenie do koła naukowego oczekuje na akceptację opiekuna.'),
        'circle'
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listCircleApplications(
  circleId: string,
  uid: string,
  isCircleOwnerOrAdmin: boolean
): Promise<CircleApplication[]> {
  const path = `circles/${circleId}/applications`;
  try {
    const q = isCircleOwnerOrAdmin
      ? query(collection(db, 'circles', circleId, 'applications'), limit(50))
      : query(
          collection(db, 'circles', circleId, 'applications'),
          where('applicantId', '==', uid),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CircleApplication, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function decideCircleApplication(
  circleId: string,
  applicationId: string,
  status: 'approved' | 'rejected'
) {
  const path = `circles/${circleId}/applications/${applicationId}`;
  try {
    await updateDoc(doc(db, 'circles', circleId, 'applications', applicationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** The person's own name and place at the university. Rights are never changed here. */
export async function updateOwnProfile(uid: string, details: Pick<UserProfile, 'displayName' | 'faculty' | 'department'>) {
  try {
    await updateDoc(doc(db, 'users', uid), { ...details, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- What people say about themselves ---

/** Null also when the profile exists but is private: the rules do not tell the two apart. */
export async function getProfilePage(uid: string): Promise<ProfilePage | null> {
  try {
    const snap = await getDoc(doc(db, 'profilePages', uid));
    return snap.exists() ? readProfilePage(uid, snap.data()) : null;
  } catch (err) {
    if ((err as { code?: string }).code === 'permission-denied') return null;
    handleFirestoreError(err, OperationType.GET, `profilePages/${uid}`);
  }
}

/** Saves everything but the files, which are saved as soon as they are chosen. */
export async function saveProfilePage({ uid, files: _files, ...content }: ProfilePage) {
  const ref = doc(db, 'profilePages', uid);
  try {
    if ((await getDoc(ref)).exists()) await updateDoc(ref, { ...content, updatedAt: serverTimestamp() });
    else await setDoc(ref, { ...content, files: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profilePages/${uid}`);
  }
}

const partRef = (uid: string, slot: ProfileSlot, part: number) => doc(db, 'profilePages', uid, 'parts', `${slot}-${part}`);

/** Puts a PDF in its slot, or empties the slot. Returns the files the profile has afterwards. */
export async function setProfileFile(uid: string, slot: ProfileSlot, file: { name: string; bytes: Uint8Array } | null): Promise<ProfileFile[]> {
  const ref = doc(db, 'profilePages', uid);
  try {
    const snap = await getDoc(ref);
    const others = (snap.exists() ? readProfilePage(uid, snap.data()).files : []).filter((f) => f.slot !== slot);
    const files = file ? [...others, { slot, name: clip(file.name, 120), size: file.bytes.length }] : others;
    const batch = writeBatch(db);
    if (snap.exists()) {
      batch.update(ref, { files, updatedAt: serverTimestamp() });
    } else {
      const { uid: _uid, ...empty } = newProfilePage(uid);
      batch.set(ref, { ...empty, files, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    for (let part = 0; part < FILE_PARTS; part++) {
      const bytes = file?.bytes.slice(part * FILE_PART_BYTES, (part + 1) * FILE_PART_BYTES);
      if (bytes?.length) batch.set(partRef(uid, slot, part), { data: Bytes.fromUint8Array(bytes) });
      else batch.delete(partRef(uid, slot, part));
    }
    await batch.commit();
    return files;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profilePages/${uid}/parts/${slot}`);
  }
}

export async function getProfileFile(uid: string, file: ProfileFile): Promise<Blob> {
  try {
    const parts = await Promise.all(
      Array.from({ length: partsOf(file.size) }, (_, part) => getDoc(partRef(uid, file.slot, part)))
    );
    const blob = new Blob(
      parts.map((p) => new Uint8Array((p.data()?.data as Bytes | undefined)?.toUint8Array() ?? [])),
      // Always a PDF, whatever was stored, so that it can never open as a web page.
      { type: 'application/pdf' }
    );
    if (blob.size !== file.size) throw new Error('Incomplete file');
    return blob;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `profilePages/${uid}/parts/${file.slot}`);
  }
}

export interface Person {
  user: UserProfile;
  page: ProfilePage;
}

const withUser = async (page: ProfilePage): Promise<Person | null> => {
  const snap = await getDoc(doc(db, 'users', page.uid));
  return snap.exists() ? { page, user: { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) } } : null;
};

/** People who show their profile to others. */
export async function listPeople(): Promise<Person[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profilePages'), where('visibility', '==', 'members'), limit(100)));
    const people = await Promise.all(snap.docs.map((d) => withUser(readProfilePage(d.id, d.data()))));
    return people
      .filter((p) => p !== null)
      .sort((a, b) => a.user.displayName.localeCompare(b.user.displayName, 'pl'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'profilePages');
  }
}

export async function getPerson(uid: string): Promise<Person | null> {
  const page = await getProfilePage(uid);
  try {
    return page && (await withUser(page));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

/** Published works a person added in "Badania i publikacje". */
export async function listPublishedBy(uid: string): Promise<Publication[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'publications'), where('ownerId', '==', uid), where('status', '==', 'published'), limit(20))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Publication, 'id'>) }))
      .sort((a, b) => b.year - a.year);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publications');
  }
}

// --- Roles in circles: asked for by the person, accepted by the chair ---
type CircleRoleDetails = Pick<CircleRoleRequest, 'userName' | 'faculty' | 'circleName' | 'role'>;

export const newCircleRole = (userId: string, details: CircleRoleDetails) => ({
  ...details,
  userId,
  status: 'pending',
  circleId: '',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

export async function getCircleRole(uid: string): Promise<CircleRoleRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'circleRoles', uid));
    return snap.exists() ? (snap.data() as CircleRoleRequest) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `circleRoles/${uid}`);
  }
}

/** A changed role has to be accepted again. */
export async function askForCircleRole(uid: string, details: CircleRoleDetails) {
  try {
    await setDoc(doc(db, 'circleRoles', uid), newCircleRole(uid, details));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `circleRoles/${uid}`);
  }
}

export async function listCircleRoles(circle: ScientificCircle): Promise<CircleRoleRequest[]> {
  try {
    // Accepted people stay with the circle when its name changes, so look for them by its id.
    const find = (field: 'circleName' | 'circleId', value: string) =>
      getDocs(query(collection(db, 'circleRoles'), where(field, '==', value), where('status', 'in', ['pending', 'accepted']), limit(200)));
    const found = await Promise.all([find('circleName', circle.name), find('circleId', circle.id)]);
    const people = new Map(found.flatMap((snap) => snap.docs.map((d) => [d.id, d.data() as CircleRoleRequest])));
    return [...people.values()]
      .filter((r) => r.role !== 'chair' && (r.circleId === '' || r.circleId === circle.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'circleRoles');
  }
}

/** Only the chair may do this. Board roles also open the circle's account; losing a role closes it. */
export async function decideCircleRole(circle: ScientificCircle, request: CircleRoleRequest, accepted: boolean) {
  const path = `circleRoles/${request.userId}`;
  const onBoard = accepted && request.role !== 'member';
  const change = accepted ? 1 : request.status === 'accepted' && circle.membersCount > 1 ? -1 : 0;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'circleRoles', request.userId), {
      status: accepted ? 'accepted' : 'rejected',
      circleId: circle.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'circles', circle.id), {
      managerIds: onBoard ? arrayUnion(request.userId) : arrayRemove(request.userId),
      membersCount: increment(change),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Research Projects & Budget Settlements ---
export async function listProjects(uid: string, isAdmin: boolean): Promise<ResearchProject[]> {
  const path = 'projects';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(60))
      : query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ResearchProject, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProject(
  ownerId: string,
  payload: {
    title: string;
    circleId?: string;
    grantProgram: string;
    fundingSource: string;
    currency: 'PLN' | 'EUR';
    totalBudget: number;
    startDate: string;
    endDate: string;
    summary: string;
  }
) {
  const path = 'projects';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId,
      circleId: clip(payload.circleId || '', 128),
      title: clip(payload.title, 180),
      grantProgram: clip(payload.grantProgram, 120),
      fundingSource: clip(payload.fundingSource, 120),
      currency: payload.currency,
      totalBudget: Math.max(0, Number(payload.totalBudget) || 0),
      spentBudget: 0,
      status: 'active',
      startDate: clip(payload.startDate, 20),
      endDate: clip(payload.endDate, 20),
      summary: clip(payload.summary, 1200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(
      awardUserXP(ownerId, 80),
      sendSmartNotification(
        ownerId,
        t('Nowy projekt badawczy uruchomiony'),
        t('Projekt „{0}” ({1}) został dodany do ewidencji budżetowej.', clip(payload.title, 100), payload.grantProgram),
        'budget'
      )
    );
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listProjectExpenses(projectId: string, uid: string, isAdmin: boolean): Promise<ProjectExpense[]> {
  const path = `projects/${projectId}/expenses`;
  try {
    const q = isAdmin
      ? query(collection(db, 'projects', projectId, 'expenses'), limit(50))
      : query(
          collection(db, 'projects', projectId, 'expenses'),
          where('ownerId', '==', uid),
          limit(50)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectExpense, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addProjectExpense(
  projectId: string,
  ownerId: string,
  payload: {
    category: ProjectExpense['category'];
    title: string;
    invoiceNumber: string;
    amount: number;
  }
) {
  const path = `projects/${projectId}/expenses`;
  try {
    const amountNum = Math.max(0.01, Number(payload.amount) || 0.01);
    // One batch, so the expense and the project total can never disagree.
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'projects', projectId, 'expenses')), {
      projectId,
      ownerId,
      category: payload.category,
      title: clip(payload.title, 160),
      invoiceNumber: clip(payload.invoiceNumber, 60),
      amount: amountNum,
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId), {
      spentBudget: increment(amountNum),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await afterSave(awardUserXP(ownerId, 25));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateExpenseStatus(
  projectId: string,
  expense: ProjectExpense,
  status: 'approved' | 'rejected'
) {
  const path = `projects/${projectId}/expenses/${expense.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'projects', projectId, 'expenses', expense.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    // A rejected invoice was never spent, so give the money back to the budget.
    if (status === 'rejected') {
      batch.update(doc(db, 'projects', projectId), {
        spentBudget: increment(-expense.amount),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Room & Equipment Reservations ---
export async function listReservations({ includePast = false } = {}): Promise<ResourceReservation[]> {
  const path = 'reservations';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['pending', 'confirmed']),
      limit(300)
    );
    const snap = await getDocs(q);
    const today = isoDate(new Date());
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ResourceReservation, 'id'>) }))
      .filter((r) => includePast || r.date >= today)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/** Asks the server for bookings of one resource on one day that overlap a slot. */
export async function findReservationConflict(slot: {
  resourceName: string;
  date: string;
  startTime: string;
  endTime: string;
}): Promise<ResourceReservation | undefined> {
  const path = 'reservations';
  try {
    const snap = await getDocsFromServer(
      query(
        collection(db, path),
        where('resourceName', '==', slot.resourceName),
        where('date', '==', slot.date),
        where('status', 'in', ['pending', 'confirmed']),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ResourceReservation, 'id'>) }))
      .find((r) => r.startTime < slot.endTime && r.endTime > slot.startTime);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createReservation(
  ownerId: string,
  payload: {
    resourceType: 'room' | 'equipment';
    resourceName: string;
    location: string;
    requesterName: string;
    circleName: string;
    date: string;
    startTime: string;
    endTime: string;
    purpose: string;
  }
) {
  const path = 'reservations';
  try {
    await addDoc(collection(db, path), {
      ownerId,
      resourceType: payload.resourceType,
      resourceName: clip(payload.resourceName, 140),
      location: clip(payload.location, 140),
      requesterName: clip(payload.requesterName, 100),
      circleName: clip(payload.circleName, 140),
      date: clip(payload.date, 20),
      startTime: clip(payload.startTime, 10),
      endTime: clip(payload.endTime, 10),
      purpose: clip(payload.purpose, 400),
      status: 'confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(
      awardUserXP(ownerId, 20),
      sendSmartNotification(
        ownerId,
        t('Potwierdzono rezerwację: {0}', clip(t(payload.resourceName), 80)),
        t('Termin: {0}, godz. {1}–{2}.', payload.date, payload.startTime, payload.endTime),
        'reservation'
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelReservation(reservationId: string) {
  const path = `reservations/${reservationId}`;
  try {
    await updateDoc(doc(db, 'reservations', reservationId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Research & Publications ---
export async function listPublications(uid: string): Promise<Publication[]> {
  const path = 'publications';
  try {
    const [mineSnap, pubSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('ownerId', '==', uid), limit(40))),
      getDocs(query(collection(db, path), where('status', '==', 'published'), limit(40))),
    ]);
    const map = new Map<string, Publication>();
    for (const d of [...mineSnap.docs, ...pubSnap.docs]) {
      map.set(d.id, { id: d.id, ...(d.data() as Omit<Publication, 'id'>) });
    }
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPublication(
  ownerId: string,
  payload: {
    title: string;
    authors: string;
    journal: string;
    year: number;
    doi?: string;
    type: Publication['type'];
    status: Publication['status'];
    abstractText: string;
    openAccess: boolean;
  }
) {
  const path = 'publications';
  try {
    await addDoc(collection(db, path), {
      ownerId,
      title: clip(payload.title, 240),
      authors: clip(payload.authors, 300),
      journal: clip(payload.journal, 160),
      year: Math.min(2100, Math.max(1950, Number(payload.year) || 2026)),
      doi: clip(payload.doi || '', 100),
      type: payload.type,
      status: payload.status,
      abstractText: clip(payload.abstractText, 2500),
      openAccess: Boolean(payload.openAccess),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(awardUserXP(ownerId, 70));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- AI Podcasts & Subscriptions ---
export async function listPodcasts(): Promise<PodcastEpisode[]> {
  const path = 'podcasts';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['planned', 'scripted', 'published']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PodcastEpisode, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPodcastEpisode(
  ownerId: string,
  payload: {
    title: string;
    hostName: string;
    guestName: string;
    category: string;
    sourceArticleTitle: string;
    scriptText: string;
    scheduledDate: string;
    status: PodcastEpisode['status'];
    durationMinutes: number;
  }
) {
  const path = 'podcasts';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId,
      title: clip(payload.title, 180),
      hostName: clip(payload.hostName, 100),
      guestName: clip(payload.guestName, 100),
      category: clip(payload.category, 80),
      sourceArticleTitle: clip(payload.sourceArticleTitle, 240),
      scriptText: clip(payload.scriptText, 8000),
      scheduledDate: clip(payload.scheduledDate, 30),
      status: payload.status,
      playsCount: 0,
      durationMinutes: Math.max(1, Math.min(300, Math.round(payload.durationMinutes || 8))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(
      awardUserXP(ownerId, 65),
      sendSmartNotification(
        ownerId,
        t('Zapisano odcinek podcastu naukowego'),
        t('Odcinek „{0}” został dodany do Studia Podcastów AI.', clip(payload.title, 90)),
        'podcast'
      )
    );
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function incrementPodcastPlays(podcastId: string) {
  const path = `podcasts/${podcastId}`;
  try {
    await updateDoc(doc(db, 'podcasts', podcastId), {
      playsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listSubscriptions(uid: string): Promise<PodcastSubscription[]> {
  const path = 'subscriptions';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PodcastSubscription, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function togglePodcastSubscription(
  uid: string,
  channelId: string,
  channelName: string,
  existing?: PodcastSubscription
) {
  const docId = `${uid}_${channelId}`;
  const path = `subscriptions/${docId}`;
  try {
    if (existing) {
      await updateDoc(doc(db, 'subscriptions', existing.id), {
        active: !existing.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'subscriptions', docId), {
        userId: uid,
        channelId,
        channelName: clip(channelName, 140),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- Presentations ---
export async function listPresentations(uid: string, isAdmin: boolean): Promise<PresentationDeck[]> {
  const path = 'presentations';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(40))
      : query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PresentationDeck, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPresentation(
  ownerId: string,
  payload: {
    title: string;
    researchTopic: string;
    targetAudience: string;
    slidesCount: number;
    slidesContent: string;
    coachFeedback: string;
    rehearsalMinutes: number;
  }
) {
  const path = 'presentations';
  try {
    await addDoc(collection(db, path), {
      ownerId,
      title: clip(payload.title, 180),
      researchTopic: clip(payload.researchTopic, 240),
      targetAudience: clip(payload.targetAudience, 120),
      slidesCount: Math.max(1, Math.min(100, payload.slidesCount)),
      slidesContent: clip(payload.slidesContent, 8000),
      coachFeedback: clip(payload.coachFeedback, 2000),
      rehearsalMinutes: Math.max(0, Math.min(600, payload.rehearsalMinutes)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(awardUserXP(ownerId, 55));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Deanery Reports ---
export async function listDeaneryReports(uid: string, isAdmin: boolean): Promise<DeaneryReport[]> {
  const path = 'reports';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeaneryReport, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createDeaneryReport(
  ownerId: string,
  payload: {
    title: string;
    circleName: string;
    academicYear: string;
    summaryText: string;
    status: 'draft' | 'submitted';
  }
) {
  const path = 'reports';
  try {
    await addDoc(collection(db, path), {
      ownerId,
      title: clip(payload.title, 180),
      circleName: clip(payload.circleName, 140),
      academicYear: clip(payload.academicYear, 20),
      summaryText: clip(payload.summaryText, 8000),
      status: payload.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await afterSave(awardUserXP(ownerId, 50));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function approveDeaneryReport(reportId: string) {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Users, Gamification & RODO ---
export async function listLeaderboardUsers(max = 30): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('role', 'in', ['student', 'researcher', 'admin']),
      limit(max)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }))
      .sort((a, b) => (b.xp || 0) - (a.xp || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/** Ids of the people in the admin registry, which is what the rules check. */
export async function listAdminIds(): Promise<string[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// --- STN member list: everyone on it is an administrator ---
export async function listStnMembers(): Promise<StnMember[]> {
  const path = 'stnMembers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.docs
      .map((d) => d.data() as StnMember)
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/** `emails` must be new to the list; the rules refuse to overwrite an entry. */
export async function addStnMembers(actorId: string, emails: string[]) {
  const path = 'stnMembers';
  try {
    const batch = writeBatch(db);
    for (const email of emails) {
      batch.set(doc(db, 'stnMembers', email), { email, role: 'member', addedBy: actorId, createdAt: serverTimestamp() });
    }
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId,
      action: 'STN_MEMBERS_ADDED',
      resourceType: 'stnMembers',
      details: `Dodano do listy członków STN: ${emails.length}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Changes a function in STN or lets the person help with approving circles.
 * `outgoing` is the present chair, who becomes an ordinary member in the same step.
 */
export async function updateStnMember(
  actorId: string,
  member: StnMember,
  changes: { role: StnRole; approvesCircles: boolean },
  outgoing?: StnMember
) {
  const path = `stnMembers/${member.email}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stnMembers', member.email), changes);
    if (outgoing) batch.update(doc(db, 'stnMembers', outgoing.email), { role: 'member', approvesCircles: false });
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId,
      action: 'STN_ROLE_CHANGED',
      resourceType: 'stnMembers',
      details: `${member.uid ?? 'osoba bez konta'}: ${changes.role}${changes.approvesCircles ? ', zatwierdza koła' : ''}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export const newStnRequest = (userId: string, details: Pick<StnRequest, 'userName' | 'email' | 'faculty' | 'role'>) => ({
  ...details,
  email: details.email.toLowerCase(),
  userId,
  status: 'pending',
  createdAt: serverTimestamp(),
});

export async function askForStnRole(uid: string, details: Pick<StnRequest, 'userName' | 'email' | 'faculty' | 'role'>) {
  try {
    await setDoc(doc(db, 'stnRequests', uid), newStnRequest(uid, details));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stnRequests/${uid}`);
  }
}

export async function getStnRequest(uid: string): Promise<StnRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'stnRequests', uid));
    return snap.exists() ? (snap.data() as StnRequest) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `stnRequests/${uid}`);
  }
}

export async function listStnRequests(): Promise<StnRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stnRequests'), where('status', '==', 'pending'), limit(200)));
    return snap.docs.map((d) => d.data() as StnRequest).sort((a, b) => a.userName.localeCompare(b.userName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'stnRequests');
  }
}

/** `member` is the person's entry when their address is on the list already. */
export async function acceptStnRequest(actorId: string, request: StnRequest, member?: StnMember, outgoing?: StnMember) {
  const path = `stnRequests/${request.userId}`;
  try {
    const batch = writeBatch(db);
    const entry = doc(db, 'stnMembers', request.email);
    if (member) {
      batch.update(entry, { role: request.role, approvesCircles: member.approvesCircles ?? false });
    } else {
      batch.set(entry, { email: request.email, role: request.role, uid: request.userId, addedBy: actorId, createdAt: serverTimestamp() });
    }
    if (outgoing) batch.update(doc(db, 'stnMembers', outgoing.email), { role: 'member', approvesCircles: false });
    batch.delete(doc(db, 'stnRequests', request.userId));
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId,
      action: 'STN_ROLE_ACCEPTED',
      resourceType: 'stnMembers',
      details: `${request.userId}: ${request.role}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  await afterSave(
    sendSmartNotification(
      request.userId,
      t('Twoja funkcja w STN jest przyjęta'),
      t('Odśwież stronę, a zobaczysz panel administratora.'),
      'system'
    )
  );
}

export async function rejectStnRequest(request: StnRequest) {
  try {
    await updateDoc(doc(db, 'stnRequests', request.userId), { status: 'rejected' });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `stnRequests/${request.userId}`);
  }
}

export async function removeStnMember(actorId: string, member: StnMember) {
  const path = 'stnMembers';
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'stnMembers', member.email));
    // The log keeps the account id, not the e-mail address.
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId,
      action: 'STN_MEMBER_REMOVED',
      resourceType: 'stnMembers',
      details: `Usunięto z listy członków STN: ${member.uid ?? 'osoba bez konta'}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Admin rights come from `/admins/{uid}`; the role on the profile is only a
 * label. One batch keeps the two in step and leaves a trace in the audit log.
 */
export async function updateUserRoleByAdmin(actorId: string, uid: string, role: UserProfile['role']) {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
    if (role === 'admin') {
      batch.set(doc(db, 'admins', uid), { uid, grantedBy: actorId, createdAt: serverTimestamp() });
    } else {
      batch.delete(doc(db, 'admins', uid));
    }
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId,
      action: 'USER_ROLE_CHANGED',
      resourceType: 'users',
      details: `Nowa rola użytkownika ${uid}: ${role}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAuditLogs(uid: string, isAdmin: boolean): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('actorId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updatePrivateRodoAndSSO(
  uid: string,
  updates: Partial<Omit<UserPrivatePII, 'uid' | 'createdAt' | 'updatedAt'>>
) {
  const path = `users/${uid}/private/pii`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'pii'), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog(uid, 'RODO_PREFERENCES_UPDATED', 'users/private/pii', 'Zaktualizowano zgody RODO lub powiązanie z systemem uczelnianym.');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function anonymizeAndEraseUserData(uid: string, email?: string | null) {
  const path = `users/${uid}`;
  try {
    await recordAuditLog(uid, 'RODO_ERASURE_REQUEST', 'users', 'Użytkownik zażądał usunięcia danych osobowych (Art. 17 RODO).');
    const profile = writeBatch(db);
    for (const slot of FILE_SLOTS) for (let part = 0; part < FILE_PARTS; part++) profile.delete(partRef(uid, slot, part));
    profile.delete(doc(db, 'profilePages', uid));
    await profile.commit();
    await deleteDoc(doc(db, 'circleRoles', uid));
    await deleteDoc(doc(db, 'stnRequests', uid));
    await deleteDoc(doc(db, 'users', uid, 'private', 'pii'));
    await deleteDoc(doc(db, 'users', uid));
    if (email) await deleteDoc(doc(db, 'stnMembers', email.toLowerCase()));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Reminder about the nearest call that is still open. */
export function grantReminder(): { title: string; body: string } {
  const next = sortGrants(POLISH_AND_EU_GRANTS)[0];
  if (!isGrantOpen(next)) {
    return {
      title: t('Sprawdź nowe nabory grantowe'),
      body: t('Wszystkie nabory w katalogu są zakończone. Sprawdź terminy na stronach instytucji.'),
    };
  }
  return {
    title: t('Najbliższy nabór grantowy'),
    body: t('{0}: termin {1}. Sprawdź szczegóły w wyszukiwarce grantów.', t(next.title), next.deadline),
  };
}

// Explicit one-time university starter dataset seeding (<= 8 docs, user-triggered only)
export async function seedUniversityDemoData(uid: string, displayName: string, approved = false) {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const c1 = doc(collection(db, 'circles'));
  batch.set(c1, {
    ownerId: uid,
    name: t('Koło Naukowe Sztucznej Inteligencji i Robotyki'),
    acronym: 'KNSIR',
    faculty: 'Wydział Lekarski',
    supervisor: t('dr hab. inż. Anna Kowalczyk, prof. uczelni'),
    description: t('Zespół realizujący projekty z zakresu robotyki autonomicznej, wizji komputerowej i energooszczędnych modeli edge AI w laboratoriach uczelni.'),
    status: approved ? 'active' : 'pending',
    annualBudgetPln: 65000,
    spentPln: 28400,
    membersCount: 28,
    recruitmentOpen: true,
    createdAt: now,
    updatedAt: now,
  });

  const c2 = doc(collection(db, 'circles'));
  batch.set(c2, {
    ownerId: uid,
    name: t('Studenckie Koło Biotechnologii i Bioinformatyki'),
    acronym: 'SKBiB',
    faculty: 'Międzyuczelniany Wydział Biotechnologii UG i GUMed',
    supervisor: t('prof. dr hab. Piotr Zieliński'),
    description: t('Interdyscyplinarne badania nad biosensorami diagnostycznymi, sekwencjonowaniem nanoporowym oraz analizą danych genomicznych.'),
    status: approved ? 'active' : 'pending',
    annualBudgetPln: 48000,
    spentPln: 19250,
    membersCount: 19,
    recruitmentOpen: true,
    createdAt: now,
    updatedAt: now,
  });

  const p1 = doc(collection(db, 'projects'));
  batch.set(p1, {
    ownerId: uid,
    circleId: c1.id,
    title: t('Autonomiczna inspekcja termowizyjna infrastruktury fotowoltaicznej'),
    grantProgram: t('MNiSW — SKN Tworzą Innowacje'),
    fundingSource: t('Ministerstwo Nauki i Szkolnictwa Wyższego'),
    currency: 'PLN',
    totalBudget: 68500,
    spentBudget: 31200,
    status: 'active',
    startDate: '2026-01-15',
    endDate: '2026-12-30',
    summary: t('Opracowanie lekkiego bezzałogowego systemu z detekcją anomalii termicznych w czasie rzeczywistym na układach klasy embedded.'),
    createdAt: now,
    updatedAt: now,
  });

  const p2 = doc(collection(db, 'projects'));
  batch.set(p2, {
    ownerId: uid,
    circleId: c2.id,
    title: t('Algorytmy uczenia maszynowego w predykcji biomarkerów zapalnych'),
    grantProgram: 'NCN PRELUDIUM 25',
    fundingSource: t('Narodowe Centrum Nauki'),
    currency: 'PLN',
    totalBudget: 195000,
    spentBudget: 64800,
    status: 'active',
    startDate: '2026-03-01',
    endDate: '2028-02-28',
    summary: t('Walidacja wielomodalnych modeli statystycznych na otwartych kohortach klinicznych z zachowaniem prywatności różnicowej.'),
    createdAt: now,
    updatedAt: now,
  });

  const r1 = doc(collection(db, 'reservations'));
  batch.set(r1, {
    ownerId: uid,
    resourceType: 'room',
    resourceName: 'Laboratorium Robotyki i Fotoniki (L-108)',
    location: 'Pawilon Laboratoryjny, I p.',
    requesterName: clip(displayName, 100),
    circleName: 'KNSIR',
    date: daysFromToday(1),
    startTime: '14:00',
    endTime: '17:00',
    purpose: t('Kalibracja kamery termowizyjnej i testy napędu prototypu.'),
    status: 'confirmed',
    createdAt: now,
    updatedAt: now,
  });

  const pub1 = doc(collection(db, 'publications'));
  batch.set(pub1, {
    ownerId: uid,
    title: 'Quantized Vision Transformers for Real-Time Photovoltaic Fault Localization',
    authors: `${clip(displayName, 80)}, A. Kowalczyk, M. Nowak`,
    journal: 'IEEE Access (Open Access)',
    year: 2026,
    doi: '10.1109/ACCESS.2026.3410982',
    type: 'article',
    status: 'published',
    abstractText: t('We present a 4-bit quantized vision architecture running at 42 FPS on edge modules for aerial photovoltaic micro-crack and hotspot detection with 96.4% precision.'),
    openAccess: true,
    createdAt: now,
    updatedAt: now,
  });

  const pod1 = doc(collection(db, 'podcasts'));
  batch.set(pod1, {
    ownerId: uid,
    title: t('Jak zdobyć pierwszy grant NCN PRELUDIUM jeszcze przed doktoratem?'),
    hostName: clip(displayName, 80),
    guestName: 'dr hab. Anna Kowalczyk',
    category: t('Granty i Kariera'),
    sourceArticleTitle: t('Przewodnik oceny wniosków w panelach ST i NZ 2026'),
    scriptText: t('Prowadzący: Witamy w podcaście AkademiaOS. Dziś rozmawiamy o tym, jak młodzi badacze mogą skutecznie zaplanować pierwszy wniosek PRELUDIUM.\nGość: Kluczem jest jasno postawiona hipoteza badawcza i realistyczny plan zarządzania ryzykiem już w opisie skróconym.'),
    scheduledDate: daysFromToday(2),
    status: 'published',
    playsCount: 142,
    durationMinutes: 14,
    createdAt: now,
    updatedAt: now,
  });

  const n1 = doc(collection(db, 'notifications'));
  batch.set(n1, {
    userId: uid,
    ...grantReminder(),
    category: 'grant',
    priority: 'high',
    read: false,
    createdAt: now,
  });

  try {
    await batch.commit();
    await awardUserXP(uid, 150);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
  }
}
