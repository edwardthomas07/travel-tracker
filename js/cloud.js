/* Optional sync through Firebase, for the app running on its own (not inside Claude).
   The Firebase files load only when a project is set in firebase-config.js. */
const Cloud=(()=>{
  let auth=null,fs=null,user=null,state=FIREBASE?'loading':'off',told=()=>{},away=0;
  const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error(src));document.head.append(s)});
  const set=s=>{state=s;told()};
  async function start(fn){
    told=fn;if(!FIREBASE||window.claude||window.top!==window)return;
    try{for(const n of['app','auth','firestore'])await load(`vendor/firebase-${n}-compat.js`)}catch{return set('failed')}
    const{emulator,...cfg}=FIREBASE;firebase.initializeApp(cfg);auth=firebase.auth();fs=firebase.firestore();
    if(emulator){auth.useEmulator(emulator.auth,{disableWarnings:true});fs.useEmulator(...emulator.store)}
    auth.onAuthStateChanged(u=>{
      if(u?.uid===user?.uid&&state!=='loading')return;
      user=u;Store.detach();if(u){const c=fs.collection('users').doc(u.uid).collection('places');
        // Metadata changes are needed: they alone say that cached data is confirmed by the server.
        Store.attach({doc:k=>c.doc(k),onSnapshot:(f,e)=>c.onSnapshot({includeMetadataChanges:true},f,e)},u.uid)}set(u?'in':'out')});
    // A phone freezes the connection while the app is in the background: open a new one on return.
    document.addEventListener('visibilitychange',()=>{if(document.hidden)away=Date.now();else if(user&&away&&Date.now()-away>30000)fs.disableNetwork().then(()=>fs.enableNetwork()).catch(()=>{})});
  }
  const WHY={'auth/invalid-credential':'That email and password do not match.','auth/invalid-login-credentials':'That email and password do not match.','auth/wrong-password':'That email and password do not match.','auth/user-not-found':'That email and password do not match.','auth/invalid-email':'That email address does not look right.','auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'No connection. Try again when you are online.','auth/user-disabled':'This account is turned off in Firebase.','auth/operation-not-allowed':'Email and password sign-in is not turned on in Firebase.'};
  const run=f=>f().then(()=>'',e=>WHY[e?.code]||'That did not work. Try again in a moment.');
  return{start,state:()=>state,email:()=>user?.email||'',
    signIn:(e,p)=>run(()=>auth.signInWithEmailAndPassword(e,p)),
    reset:e=>run(()=>auth.sendPasswordResetEmail(e)),
    signOut:()=>run(()=>auth.signOut())};
})();
