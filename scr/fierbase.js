
import { initializeApp } from "firebase/app";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";

import { getFirestore } from "firebase/firestore";

import {
  getDatabase
} from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyB6lD_6jl4OfB-CZ4id80H8BnnwtSbHXcg",
  authDomain: "morsecloud.firebaseapp.com",
  projectId: "morsecloud",
  storageBucket: "morsecloud.firebasestorage.app",
  messagingSenderId: "502988450306",
  appId: "1:502988450306:web:fce85f380822df625a951b",
  measurementId: "G-518W19NNS5",
  databaseURL: "https://morsecloud-default-rtdb.firebaseio.com"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const realtimeDB = getDatabase(app);

export {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
};

export default app;
