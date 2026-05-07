import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  deleteDoc, 
  serverTimestamp,
  addDoc
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { Message, Conversation } from '../../types';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const subscribeToConversations = (userId: string, callback: (conversations: Conversation[]) => void) => {
  const path = `users/${userId}/conversations`;
  const q = query(
    collection(db, path),
    orderBy('updatedAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const conversations = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now()
      } as Conversation;
    });
    callback(conversations);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path);
  });
};

export const subscribeToMessages = (userId: string, conversationId: string, callback: (messages: Message[]) => void) => {
  const path = `users/${userId}/conversations/${conversationId}/messages`;
  const q = query(
    collection(db, path),
    orderBy('timestamp', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        timestamp: data.timestamp?.toMillis?.() || Date.now()
      } as Message;
    });
    callback(messages);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path);
  });
};

export const createConversation = async (userId: string, title: string) => {
  const path = `users/${userId}/conversations`;
  try {
    const convRef = doc(collection(db, path));
    const conversation = {
      id: convRef.id,
      title,
      userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(convRef, conversation);
    return conversation;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const addMessageToFirestore = async (userId: string, conversationId: string, message: Omit<Message, 'id'>) => {
  const path = `users/${userId}/conversations/${conversationId}/messages`;
  try {
    const msgRef = doc(collection(db, path));
    const fullMessage = {
      ...message,
      id: msgRef.id,
      timestamp: serverTimestamp()
    };
    await setDoc(msgRef, fullMessage);
    
    // Update conversation updatedAt
    await setDoc(doc(db, `users/${userId}/conversations`, conversationId), {
      updatedAt: serverTimestamp()
    }, { merge: true });
    
    return fullMessage;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const deleteConversationFromFirestore = async (userId: string, conversationId: string) => {
  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, `users/${userId}/conversations`, conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
};

export const togglePinConversation = async (userId: string, conversationId: string, isPinned: boolean) => {
  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await setDoc(doc(db, path), {
      isPinned: !isPinned,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};
