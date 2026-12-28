// firebase.js
// Inicializa Firebase una sola vez para toda la app y reexporta las funciones
// que se usan. La versión del SDK vive solo aquí.
//
// La config es pública por diseño: lo que protege los datos son las Reglas
// de Firestore (firestore.rules), no estas claves.
//
// Proyecto de Firebase propio de Crea+: creamas-c15e3.
// Si apiKey quedara vacía, el ingreso muestra un aviso y no intenta conectarse.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export {
  doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch,
  collection, getDocs, onSnapshot, query, where, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB5S655LotfedSttDOY4nv2kEJvM36w5u0",
  authDomain: "creamas-c15e3.firebaseapp.com",
  projectId: "creamas-c15e3",
  storageBucket: "creamas-c15e3.firebasestorage.app",
  messagingSenderId: "380307552416",
  appId: "1:380307552416:web:6fa1d87bc38a21162f31c5",
  measurementId: "G-T29RY2QCR7"
};

/** false mientras falte la config: la app muestra el ingreso con un aviso. */
export const configurado = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

export const app = configurado ? initializeApp(firebaseConfig) : null;
export const auth = configurado ? getAuth(app) : null;

// Caché local persistente: los datos aparecen al instante desde el disco
// y se sincronizan con la nube en segundo plano. Si el navegador no lo
// soporta, se usa Firestore normal.
let dbInstance = null;
if (configurado) {
  try {
    dbInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch (e) {
    dbInstance = getFirestore(app);
  }
}
export const db = dbInstance;
