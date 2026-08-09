// ==================================================
// HK MEET - FIREBASE APP
// COMPLETE VERSION
// CHAT + VOICE CALL + VIDEO CALL + WEBRTC
// FIXED MEDIA + ICE + HANGUP + CHAT CALL BUTTONS
// ==================================================

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    signOut,
    onAuthStateChanged,
    updateProfile
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js";

import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    query,
    where,
    getDocs,
    addDoc,
    onSnapshot,
    orderBy,
    serverTimestamp,
    updateDoc
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js";


// ==================================================
// FIREBASE CONFIG
// ==================================================

const firebaseConfig = {
    apiKey: "AIzaSyCRgHiovz-C-RuHcUIjNsv9sGD4al-ZAJ20",
    authDomain: "hk-meet.firebaseapp.com",
    projectId: "hk-meet",
    storageBucket: "hk-meet.firebasestorage.app",
    messagingSenderId: "15804242153",
    appId: "1:15804242153:web:295005ccbfce42134a7878"
};

const firebaseApp = initializeApp(firebaseConfig);

const auth = getAuth(firebaseApp);

const db = getFirestore(firebaseApp);


// ==================================================
// VARIABLES
// ==================================================

let userName = "";
let userContact = "";

let currentChatId = null;
let currentChatUserId = null;
let currentChatUserName = "";

let unsubscribeMessages = null;
let unsubscribeChats = null;


// ==================================================
// WEBRTC VARIABLES
// ==================================================

let peerConnection = null;
let localStream = null;
let remoteStream = null;

let unsubscribeIncomingCall = null;
let unsubscribeCallSignal = null;
let unsubscribeRemoteCandidates = null;

let currentCallSessionId = null;
let currentCallType = null;
let currentCallRemoteUserId = null;
let currentCallRemoteName = "";

let isEndingCall = false;

// Important: ICE candidates can arrive before
// remote description is ready.
let pendingRemoteCandidates = [];


// ==================================================
// WEBRTC CONFIG
// ==================================================

const rtcConfiguration = {

    iceServers: [

        {
            urls: "stun:stun.l.google.com:19302"
        },

        {
            urls: "stun:stun1.l.google.com:19302"
        },

        {
            urls: "stun:stun2.l.google.com:19302"
        },

        {
            urls: "stun:stun3.l.google.com:19302"
        },

        {
            urls: "stun:stun4.l.google.com:19302"
        }

    ]

};


const app = document.getElementById("app");


// ==================================================
// HELPERS
// ==================================================

function escapeHTML(text) {

    const div = document.createElement("div");

    div.textContent = String(text ?? "");

    return div.innerHTML;
}


function escapeAttribute(text) {

    return String(text ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");
}


function makeChatId(userId1, userId2) {

    return [
        userId1,
        userId2
    ]
        .sort()
        .join("_");
}


// ==================================================
// WELCOME
// ==================================================

function showWelcome() {

    stopMessageListener();
    stopChatListListener();

    app.innerHTML = `

        <div class="container">

            <div class="logo">
                HK Meet
            </div>

            <p class="tagline">
                Together, wherever you are.
            </p>

            <button onclick="showAccount()">
                Create Account
            </button>

            <button
                class="secondary"
                onclick="showLogin()"
            >
                Login
            </button>

        </div>

    `;
}


// ==================================================
// CREATE ACCOUNT SCREEN
// ==================================================

function showAccount() {

    app.innerHTML = `

        <div class="container">

            <div class="logo">
                HK Meet
            </div>

            <h2>
                Create Account
            </h2>

            <input
                type="text"
                id="name"
                placeholder="Your name"
                maxlength="40"
            >

            <input
                type="email"
                id="email"
                placeholder="Email address"
            >

            <input
                type="password"
                id="password"
                placeholder="Create password"
            >

            <button onclick="createAccount()">
                Create Account
            </button>

            <button
                class="secondary"
                onclick="showWelcome()"
            >
                ← Back
            </button>

            <p class="small">
                Your email is used only for account security.
            </p>

        </div>

    `;
}


// ==================================================
// CREATE ACCOUNT
// ==================================================

async function createAccount() {

    const name =
        document.getElementById("name")
            .value
            .trim();

    const email =
        document.getElementById("email")
            .value
            .trim()
            .toLowerCase();

    const password =
        document.getElementById("password")
            .value;


    if (
        name === "" ||
        email === "" ||
        password === ""
    ) {

        alert("Please fill all fields.");

        return;
    }


    if (name.length < 2) {

        alert("Name must contain at least 2 characters.");

        return;
    }


    if (password.length < 6) {

        alert("Password must be at least 6 characters.");

        return;
    }


    try {

        const userCredential =
            await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );


        const user =
            userCredential.user;


        await updateProfile(
            user,
            {
                displayName: name
            }
        );


        userName = name;

        userContact = email;


        await setDoc(
            doc(
                db,
                "users",
                user.uid
            ),
            {

                name: name,

                nameLower:
                    name.toLowerCase(),

                email: email,

                createdAt:
                    serverTimestamp()

            }
        );


        await sendEmailVerification(user);

        showVerification();


    } catch (error) {

        console.error(error);

        handleFirebaseError(error);
    }
}


// ==================================================
// EMAIL VERIFICATION
// ==================================================

function showVerification() {

    app.innerHTML = `

        <div class="container">

            <div class="logo">
                HK Meet
            </div>

            <h2>
                Verify your email
            </h2>

            <div class="code-box">

                <p>
                    Verification email sent to:
                </p>

                <strong>
                    ${escapeHTML(userContact)}
                </strong>

            </div>

            <p class="small">
                Open your email and click the
                verification link.
            </p>

            <button onclick="checkVerification()">
                I've Verified My Email
            </button>

            <button
                class="secondary"
                onclick="resendVerification()"
            >
                Resend Email
            </button>

            <button
                class="secondary"
                onclick="logout()"
            >
                Cancel
            </button>

        </div>

    `;
}


// ==================================================
// CHECK VERIFICATION
// ==================================================

async function checkVerification() {

    const user = auth.currentUser;


    if (!user) {

        showWelcome();

        return;
    }


    try {

        await user.reload();


        if (!user.emailVerified) {

            alert(
                "Your email is not verified yet."
            );

            return;
        }


        userName =
            user.displayName ||
            "HK Meet User";

        userContact =
            user.email;


        await loadCurrentUserProfile();


        alert(
            "Account verified successfully! ✅"
        );


        showHome();


    } catch (error) {

        console.error(error);

        alert(
            "Could not check verification status."
        );
    }
}


// ==================================================
// RESEND VERIFICATION
// ==================================================

async function resendVerification() {

    const user = auth.currentUser;


    if (!user) {

        showWelcome();

        return;
    }


    try {

        await sendEmailVerification(user);

        alert(
            "Verification email sent again. 📧"
        );

    } catch (error) {

        console.error(error);

        handleFirebaseError(error);
    }
}


// ==================================================
// LOGIN SCREEN
// ==================================================

function showLogin() {

    app.innerHTML = `

        <div class="container">

            <div class="logo">
                HK Meet
            </div>

            <h2>
                Login
            </h2>

            <input
                type="email"
                id="loginEmail"
                placeholder="Email address"
            >

            <input
                type="password"
                id="loginPassword"
                placeholder="Password"
            >

            <button onclick="login()">
                Login
            </button>

            <button
                class="secondary"
                onclick="showAccount()"
            >
                Create Account
            </button>

        </div>

    `;
}


// ==================================================
// LOGIN
// ==================================================

async function login() {

    const email =
        document.getElementById("loginEmail")
            .value
            .trim()
            .toLowerCase();

    const password =
        document.getElementById("loginPassword")
            .value;


    if (
        email === "" ||
        password === ""
    ) {

        alert(
            "Please enter your email and password."
        );

        return;
    }


    try {

        const userCredential =
            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );


        const user =
            userCredential.user;


        await user.reload();


        if (!user.emailVerified) {

            userName =
                user.displayName || "";

            userContact =
                user.email;

            showVerification();

            return;
        }


        await loadCurrentUserProfile();

        showHome();


    } catch (error) {

        console.error(error);

        handleFirebaseError(error);
    }
}


// ==================================================
// LOAD CURRENT USER PROFILE
// ==================================================

async function loadCurrentUserProfile() {

    const user = auth.currentUser;


    if (!user) {
        return;
    }


    try {

        const profileRef =
            doc(
                db,
                "users",
                user.uid
            );


        const profileSnap =
            await getDoc(profileRef);


        if (profileSnap.exists()) {

            const data =
                profileSnap.data();


            userName =
                data.name ||
                user.displayName ||
                "HK Meet User";

        } else {

            userName =
                user.displayName ||
                "HK Meet User";
        }


        userContact =
            user.email || "";


    } catch (error) {

        console.error(
            "Profile loading error:",
            error
        );


        userName =
            user.displayName ||
            "HK Meet User";

        userContact =
            user.email || "";
    }
}


// ==================================================
// HOME
// ==================================================

function showHome() {

    if (peerConnection || localStream) {

        cleanupCall(false);

    }


    const user =
        auth.currentUser;


    if (
        !user ||
        !user.emailVerified
    ) {

        showWelcome();

        return;
    }


    stopMessageListener();


    app.innerHTML = `

        <div class="home">

            <div class="home-header">

                <div class="logo-small">
                    HK Meet
                </div>

                <div class="header-icons">

                    <button
                        class="icon-btn"
                        onclick="showSearch()"
                    >
                        🔍
                    </button>

                    <button
                        class="icon-btn"
                        onclick="showProfile()"
                    >
                        👤
                    </button>

                </div>

            </div>


            <div id="homeContent"></div>


            <div class="bottom-nav">

                <button onclick="showChats()">
                    💬
                    <span>Chats</span>
                </button>

                <button onclick="showCalls()">
                    📞
                    <span>Calls</span>
                </button>

                <button onclick="showContacts()">
                    👤
                    <span>Contacts</span>
                </button>

            </div>

        </div>

    `;


    showChats();
}


// ==================================================
// CHATS
// ==================================================

function showChats() {

    const content =
        document.getElementById("homeContent");


    if (!content) {
        return;
    }


    content.innerHTML = `

        <div class="page-title">
            <h2>Chats</h2>
        </div>

        <div id="chatList">

            <div class="empty-state">

                <div class="empty-icon">
                    💬
                </div>

                <h3>
                    Loading chats...
                </h3>

            </div>

        </div>

    `;


    loadChatList();
}


// ==================================================
// CHAT LIST
// ==================================================

function loadChatList() {

    const list =
        document.getElementById("chatList");

    const user =
        auth.currentUser;


    if (!list || !user) {
        return;
    }


    stopChatListListener();


    const chatsRef =
        collection(
            db,
            "users",
            user.uid,
            "chats"
        );


    unsubscribeChats =
        onSnapshot(
            chatsRef,

            snapshot => {

                const currentList =
                    document.getElementById(
                        "chatList"
                    );


                if (!currentList) {
                    return;
                }


                if (snapshot.empty) {

                    currentList.innerHTML = `

                        <div class="empty-state">

                            <div class="empty-icon">
                                💬
                            </div>

                            <h3>
                                No chats yet
                            </h3>

                            <p>
                                Open a contact and send a message
                                to start chatting.
                            </p>

                            <button
                                onclick="showContacts()"
                            >
                                Find Contact
                            </button>

                        </div>

                    `;

                    return;
                }


                let chats = [];


                snapshot.forEach(
                    chatDoc => {

                        chats.push({

                            id:
                                chatDoc.id,

                            ...chatDoc.data()

                        });

                    }
                );


                chats.sort(
                    (a, b) => {

                        const aTime =
                            a.updatedAt &&
                            typeof a.updatedAt.toMillis ===
                                "function"
                                ? a.updatedAt.toMillis()
                                : 0;


                        const bTime =
                            b.updatedAt &&
                            typeof b.updatedAt.toMillis ===
                                "function"
                                ? b.updatedAt.toMillis()
                                : 0;


                        return bTime - aTime;

                    }
                );


                currentList.innerHTML = "";


                chats.forEach(
                    chat => {

                        const chatId =
                            chat.chatId ||
                            chat.id;

                        const otherUserId =
                            chat.otherUserId;

                        const otherUserName =
                            chat.otherUserName ||
                            "HK Meet User";


                        const firstLetter =
                            otherUserName
                                .charAt(0)
                                .toUpperCase();


                        currentList.innerHTML += `

                            <div
                                class="member"
                                style="cursor:pointer;"
                                onclick="openChat(
                                    '${escapeAttribute(chatId)}',
                                    '${escapeAttribute(otherUserId)}',
                                    '${escapeAttribute(otherUserName)}'
                                )"
                            >

                                <div class="member-info">

                                    <div class="avatar">
                                        ${escapeHTML(firstLetter)}
                                    </div>

                                    <div>

                                        <strong>
                                            ${escapeHTML(
                                                otherUserName
                                            )}
                                        </strong>

                                        <div class="status">
                                            ${escapeHTML(
                                                chat.lastMessage ||
                                                "Start chatting"
                                            )}
                                        </div>

                                    </div>

                                </div>

                            </div>

                        `;

                    }
                );

            },

            error => {

                console.error(
                    "Chat list error:",
                    error
                );


                const currentList =
                    document.getElementById(
                        "chatList"
                    );


                if (currentList) {

                    currentList.innerHTML = `

                        <div class="empty-state">

                            <h3>
                                Could not load chats
                            </h3>

                            <p>
                                ${escapeHTML(
                                    error.message
                                )}
                            </p>

                        </div>

                    `;

                }

            }
        );
}


// ==================================================
// STOP CHAT LIST
// ==================================================

function stopChatListListener() {

    if (unsubscribeChats) {

        unsubscribeChats();

        unsubscribeChats = null;

    }
}


// ==================================================
// CALLS PAGE
// ==================================================

async function showCalls() {

    const content =
        document.getElementById(
            "homeContent"
        );


    if (!content) {
        return;
    }


    stopChatListListener();


    content.innerHTML = `

        <div class="page-title">

            <h2>
                Calls
            </h2>

        </div>


        <div id="callHistory">

            <div class="empty-state">

                <div class="empty-icon">
                    📞
                </div>

                <h3>
                    Loading...
                </h3>

            </div>

        </div>

    `;


    await loadCallHistory();
}


// ==================================================
// CALL HISTORY
// ==================================================

async function loadCallHistory() {

    const container =
        document.getElementById(
            "callHistory"
        );


    if (!container) {
        return;
    }


    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    try {

        const callsRef =
            collection(
                db,
                "users",
                user.uid,
                "calls"
            );


        const snapshot =
            await getDocs(callsRef);


        if (snapshot.empty) {

            container.innerHTML = `

                <div class="empty-state">

                    <div class="empty-icon">
                        📞
                    </div>

                    <h3>
                        No calls yet
                    </h3>

                    <p>
                        Your call history will appear here.
                    </p>

                </div>

            `;

            return;
        }


        let calls = [];


        snapshot.forEach(
            callDoc => {

                calls.push({

                    id:
                        callDoc.id,

                    ...callDoc.data()

                });

            }
        );


        calls.sort(
            (a, b) => {

                const aTime =
                    a.createdAt &&
                    typeof a.createdAt.toMillis ===
                        "function"
                        ? a.createdAt.toMillis()
                        : 0;


                const bTime =
                    b.createdAt &&
                    typeof b.createdAt.toMillis ===
                        "function"
                        ? b.createdAt.toMillis()
                        : 0;


                return bTime - aTime;

            }
        );


        container.innerHTML = "";


        calls.forEach(
            call => {

                const icon =
                    call.type ===
                    "Video Call"
                        ? "📹"
                        : "📞";


                container.innerHTML += `

                    <div class="member">

                        <div class="member-info">

                            <div class="avatar">
                                ${icon}
                            </div>

                            <div>

                                <strong>
                                    ${escapeHTML(
                                        call.otherUserName ||
                                        "HK Meet User"
                                    )}
                                </strong>

                                <div class="status">
                                    ${escapeHTML(
                                        call.type ||
                                        "Call"
                                    )}
                                </div>

                            </div>

                        </div>

                    </div>

                `;

            }
        );


    } catch (error) {

        console.error(error);


        container.innerHTML = `

            <div class="empty-state">

                <h3>
                    Could not load call history
                </h3>

                <p>
                    ${escapeHTML(
                        error.message
                    )}
                </p>

            </div>

        `;
    }
}


// ==================================================
// SAVE CALL HISTORY
// ==================================================

async function saveCallHistory(
    otherUserId,
    otherUserName,
    type
) {

    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    try {

        await addDoc(
            collection(
                db,
                "users",
                user.uid,
                "calls"
            ),
            {

                otherUserId:
                    otherUserId || "",

                otherUserName:
                    otherUserName ||
                    "HK Meet User",

                type:
                    type,

                createdAt:
                    serverTimestamp()

            }
        );

    } catch (error) {

        console.error(
            "Call history error:",
            error
        );

    }
}


// ==================================================
// CONTACTS
// ==================================================

function showContacts() {

    stopChatListListener();


    const content =
        document.getElementById(
            "homeContent"
        );


    if (!content) {
        return;
    }


    content.innerHTML = `

        <div class="page-title">
            <h2>Contacts</h2>
        </div>

        <button
            class="find-contact"
            onclick="showSearch()"
        >
            🔍 Search Contact
        </button>

        <div id="contactsList">

            <div class="empty-state">

                <div class="empty-icon">
                    👥
                </div>

                <h3>
                    Loading contacts...
                </h3>

            </div>

        </div>

    `;


    loadContacts();
}


// ==================================================
// LOAD CONTACTS
// ==================================================

async function loadContacts() {

    const list =
        document.getElementById(
            "contactsList"
        );


    const currentUser =
        auth.currentUser;


    if (!list || !currentUser) {
        return;
    }


    try {

        const usersRef =
            collection(
                db,
                "users"
            );


        const snapshot =
            await getDocs(usersRef);


        if (snapshot.empty) {

            list.innerHTML = `

                <div class="empty-state">

                    <div class="empty-icon">
                        👥
                    </div>

                    <h3>
                        No contacts yet
                    </h3>

                    <p>
                        No other HK Meet users found.
                    </p>

                </div>

            `;

            return;
        }


        list.innerHTML = "";

        let foundContacts = false;


        snapshot.forEach(
            userDoc => {

                if (
                    userDoc.id ===
                    currentUser.uid
                ) {
                    return;
                }


                const data =
                    userDoc.data();


                const name =
                    data.name ||
                    "HK Meet User";


                const firstLetter =
                    name
                        .charAt(0)
                        .toUpperCase();


                foundContacts = true;


                list.innerHTML += `

                    <div
                        class="member"
                        style="cursor:pointer;"
                        onclick="showContactActions(
                            '${escapeAttribute(userDoc.id)}',
                            '${escapeAttribute(name)}'
                        )"
                    >

                        <div class="member-info">

                            <div class="avatar">
                                ${escapeHTML(firstLetter)}
                            </div>

                            <div>

                                <strong>
                                    ${escapeHTML(name)}
                                </strong>

                                <div class="status">
                                    HK Meet User
                                </div>

                            </div>

                        </div>

                        <button
                            class="call-btn"
                            onclick="event.stopPropagation(); showContactActions(
                                '${escapeAttribute(userDoc.id)}',
                                '${escapeAttribute(name)}'
                            )"
                        >
                            Open
                        </button>

                    </div>

                `;

            }
        );


        if (!foundContacts) {

            list.innerHTML = `

                <div class="empty-state">

                    <div class="empty-icon">
                        👤
                    </div>

                    <h3>
                        No other contacts
                    </h3>

                    <p>
                        Create another HK Meet account
                        to see it here.
                    </p>

                </div>

            `;

        }


    } catch (error) {

        console.error(
            "Load contacts error:",
            error
        );


        list.innerHTML = `

            <div class="empty-state">

                <h3>
                    Could not load contacts
                </h3>

                <p>
                    ${escapeHTML(
                        error.message
                    )}
                </p>

            </div>

        `;

    }
}


// ==================================================
// SEARCH
// ==================================================

function showSearch() {

    stopChatListListener();


    app.innerHTML = `

        <div class="container">

            <button
                class="back"
                onclick="showHome()"
            >
                ← Back
            </button>

            <div class="logo">
                HK Meet
            </div>

            <h2>
                Find Contact
            </h2>

            <input
                type="text"
                id="searchContact"
                placeholder="Search by name"
                maxlength="40"
                onkeydown="handleSearchKey(event)"
            >

            <button onclick="findContact()">
                Search
            </button>

            <div
                id="searchResults"
                class="search-results"
            ></div>

        </div>

    `;
}


// ==================================================
// FIND CONTACT
// ==================================================

async function findContact() {

    const searchInput =
        document.getElementById(
            "searchContact"
        );


    if (!searchInput) {
        return;
    }


    const name =
        searchInput.value.trim();


    if (name === "") {

        alert(
            "Enter a name to search."
        );

        return;
    }


    const results =
        document.getElementById(
            "searchResults"
        );


    if (!results) {
        return;
    }


    results.innerHTML = `
        <p class="small">
            Searching...
        </p>
    `;


    try {

        const nameLower =
            name.toLowerCase();


        const usersRef =
            collection(
                db,
                "users"
            );


        const q =
            query(
                usersRef,
                where(
                    "nameLower",
                    "==",
                    nameLower
                )
            );


        const snapshot =
            await getDocs(q);


        if (snapshot.empty) {

            results.innerHTML = `

                <div class="empty-state">

                    <div class="empty-icon">
                        🔍
                    </div>

                    <h3>
                        No user found
                    </h3>

                    <p>
                        We couldn't find anyone
                        with that name.
                    </p>

                </div>

            `;

            return;
        }


        results.innerHTML = "";


        snapshot.forEach(
            userDoc => {

                const foundUser =
                    userDoc.data();


                if (
                    auth.currentUser &&
                    userDoc.id ===
                    auth.currentUser.uid
                ) {

                    return;
                }


                const foundName =
                    foundUser.name ||
                    "HK Meet User";


                const firstLetter =
                    foundName
                        .charAt(0)
                        .toUpperCase();


                results.innerHTML += `

                    <div class="member">

                        <div class="member-info">

                            <div class="avatar">
                                ${escapeHTML(
                                    firstLetter
                                )}
                            </div>

                            <div>

                                <strong>
                                    ${escapeHTML(
                                        foundName
                                    )}
                                </strong>

                                <div class="status">
                                    HK Meet User
                                </div>

                            </div>

                        </div>

                        <button
                            class="call-btn"
                            onclick="showContactActions(
                                '${escapeAttribute(userDoc.id)}',
                                '${escapeAttribute(foundName)}'
                            )"
                        >
                            Open
                        </button>

                    </div>

                `;

            }
        );


        if (results.innerHTML === "") {

            results.innerHTML = `

                <div class="empty-state">

                    <div class="empty-icon">
                        👤
                    </div>

                    <h3>
                        That's you!
                    </h3>

                    <p>
                        Search for another HK Meet user.
                    </p>

                </div>

            `;

        }


    } catch (error) {

        console.error(error);


        results.innerHTML = `

            <div class="empty-state">

                <h3>
                    Search failed
                </h3>

                <p>
                    ${escapeHTML(
                        error.message
                    )}
                </p>

            </div>

        `;

    }
}


// ==================================================
// SEARCH ENTER
// ==================================================

function handleSearchKey(event) {

    if (event.key === "Enter") {

        event.preventDefault();

        findContact();

    }
}


// ==================================================
// CONTACT ACTIONS
// ==================================================

function showContactActions(
    userId,
    name
) {

    app.innerHTML = `

        <div class="container">

            <button
                class="back"
                onclick="showSearch()"
            >
                ← Back
            </button>

            <div class="contact-result">

                <div class="large-avatar">

                    ${escapeHTML(
                        name
                            .charAt(0)
                            .toUpperCase()
                    )}

                </div>

                <h2>
                    ${escapeHTML(name)}
                </h2>

                <p class="small">
                    HK Meet User
                </p>

                <button
                    onclick="openOrCreateChat(
                        '${escapeAttribute(userId)}',
                        '${escapeAttribute(name)}'
                    )"
                >
                    💬 Message
                </button>

                <button
                    onclick="startVideoCall(
                        '${escapeAttribute(userId)}',
                        '${escapeAttribute(name)}'
                    )"
                >
                    📹 Video Call
                </button>

                <button
                    class="secondary"
                    onclick="startVoiceCall(
                        '${escapeAttribute(userId)}',
                        '${escapeAttribute(name)}'
                    )"
                >
                    📞 Voice Call
                </button>

            </div>

        </div>

    `;
}


// ==================================================
// OPEN / CREATE CHAT
// ==================================================

async function openOrCreateChat(
    otherUserId,
    otherUserName
) {

    const user =
        auth.currentUser;


    if (!user) {

        showWelcome();

        return;
    }


    if (
        !otherUserId ||
        otherUserId === user.uid
    ) {

        alert(
            "You cannot chat with yourself."
        );

        return;
    }


    const chatId =
        makeChatId(
            user.uid,
            otherUserId
        );


    currentChatId =
        chatId;

    currentChatUserId =
        otherUserId;

    currentChatUserName =
        otherUserName;


    try {

        const myChatRef =
            doc(
                db,
                "users",
                user.uid,
                "chats",
                chatId
            );


        const myChatSnap =
            await getDoc(myChatRef);


        if (!myChatSnap.exists()) {

            await setDoc(
                myChatRef,
                {

                    chatId:
                        chatId,

                    otherUserId:
                        otherUserId,

                    otherUserName:
                        otherUserName,

                    lastMessage:
                        "",

                    updatedAt:
                        serverTimestamp()

                }
            );

        }


        const otherChatRef =
            doc(
                db,
                "users",
                otherUserId,
                "chats",
                chatId
            );


        const otherChatSnap =
            await getDoc(otherChatRef);


        if (!otherChatSnap.exists()) {

            await setDoc(
                otherChatRef,
                {

                    chatId:
                        chatId,

                    otherUserId:
                        user.uid,

                    otherUserName:
                        userName,

                    lastMessage:
                        "",

                    updatedAt:
                        serverTimestamp()

                }
            );

        }


        openChat(
            chatId,
            otherUserId,
            otherUserName
        );


    } catch (error) {

        console.error(error);

        handleFirebaseError(error);

    }
}


// ==================================================
// OPEN CHAT
// ==================================================

function openChat(
    chatId,
    otherUserId,
    otherUserName
) {

    currentChatId =
        chatId;

    currentChatUserId =
        otherUserId;

    currentChatUserName =
        otherUserName;


    stopMessageListener();
    stopChatListListener();


    app.innerHTML = `

        <div class="chat-screen">

            <div class="chat-header">

                <button
                    onclick="showHome()"
                >
                    ←
                </button>

                <div
                    style="
                        flex:1;
                        min-width:0;
                    "
                >

                    <strong>
                        ${escapeHTML(
                            otherUserName ||
                            "HK Meet User"
                        )}
                    </strong>

                    <small>
                        HK Meet
                    </small>

                </div>


                <!-- NEW CALL BUTTONS -->

                <button
                    class="icon-btn"
                    title="Voice Call"
                    onclick="startVoiceCall(
                        '${escapeAttribute(otherUserId)}',
                        '${escapeAttribute(otherUserName)}'
                    )"
                >
                    📞
                </button>


                <button
                    class="icon-btn"
                    title="Video Call"
                    onclick="startVideoCall(
                        '${escapeAttribute(otherUserId)}',
                        '${escapeAttribute(otherUserName)}'
                    )"
                >
                    📹
                </button>

            </div>


            <div
                class="messages"
                id="messages"
            >

                <div class="empty-state">

                    <p>
                        Loading messages...
                    </p>

                </div>

            </div>


            <div class="message-input">

                <input
                    type="text"
                    id="message"
                    placeholder="Message"
                    maxlength="1000"
                    onkeydown="handleMessageKey(event)"
                >

                <button
                    onclick="sendMessage()"
                >
                    ➤
                </button>

            </div>

        </div>

    `;


    listenToMessages(chatId);
}


// ==================================================
// LISTEN MESSAGES
// ==================================================

function listenToMessages(chatId) {

    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    const messagesRef =
        collection(
            db,
            "chats",
            chatId,
            "messages"
        );


    const q =
        query(
            messagesRef,
            orderBy(
                "createdAt",
                "asc"
            )
        );


    unsubscribeMessages =
        onSnapshot(
            q,

            snapshot => {

                const messages =
                    document.getElementById(
                        "messages"
                    );


                if (!messages) {
                    return;
                }


                if (snapshot.empty) {

                    messages.innerHTML = `

                        <div class="empty-state">

                            <div class="empty-icon">
                                💬
                            </div>

                            <p>
                                Start a conversation 👋
                            </p>

                        </div>

                    `;

                    return;
                }


                messages.innerHTML = "";


                snapshot.forEach(
                    messageDoc => {

                        const data =
                            messageDoc.data();


                        const type =
                            data.senderId ===
                            user.uid
                                ? "sent"
                                : "received";


                        messages.innerHTML += `

                            <div
                                class="message ${type}"
                            >
                                ${escapeHTML(
                                    data.text || ""
                                )}
                            </div>

                        `;

                    }
                );


                messages.scrollTop =
                    messages.scrollHeight;

            },

            error => {

                console.error(
                    "Message listener error:",
                    error
                );


                const messages =
                    document.getElementById(
                        "messages"
                    );


                if (messages) {

                    messages.innerHTML = `

                        <div class="empty-state">

                            <h3>
                                Could not load messages
                            </h3>

                            <p>
                                ${escapeHTML(
                                    error.message
                                )}
                            </p>

                        </div>

                    `;

                }

            }
        );
}


// ==================================================
// STOP MESSAGE LISTENER
// ==================================================

function stopMessageListener() {

    if (unsubscribeMessages) {

        unsubscribeMessages();

        unsubscribeMessages =
            null;

    }
}


// ==================================================
// SEND MESSAGE
// ==================================================

async function sendMessage() {

    const input =
        document.getElementById(
            "message"
        );


    if (!input) {
        return;
    }


    const message =
        input.value.trim();


    if (message === "") {
        return;
    }


    const user =
        auth.currentUser;


    if (
        !user ||
        !currentChatId ||
        !currentChatUserId
    ) {

        return;
    }


    input.disabled = true;


    try {

        await addDoc(
            collection(
                db,
                "chats",
                currentChatId,
                "messages"
            ),
            {

                senderId:
                    user.uid,

                senderName:
                    userName,

                text:
                    message,

                createdAt:
                    serverTimestamp()

            }
        );


        await setDoc(
            doc(
                db,
                "users",
                user.uid,
                "chats",
                currentChatId
            ),
            {

                chatId:
                    currentChatId,

                otherUserId:
                    currentChatUserId,

                otherUserName:
                    currentChatUserName,

                lastMessage:
                    message,

                updatedAt:
                    serverTimestamp()

            },
            {
                merge:
                    true
            }
        );


        await setDoc(
            doc(
                db,
                "users",
                currentChatUserId,
                "chats",
                currentChatId
            ),
            {

                chatId:
                    currentChatId,

                otherUserId:
                    user.uid,

                otherUserName:
                    userName,

                lastMessage:
                    message,

                updatedAt:
                    serverTimestamp()

            },
            {
                merge:
                    true
            }
        );


        input.value = "";


    } catch (error) {

        console.error(
            "Send message error:",
            error
        );

        handleFirebaseError(error);


    } finally {

        input.disabled = false;

        input.focus();

    }
}


// ==================================================
// ENTER TO SEND
// ==================================================

function handleMessageKey(event) {

    if (
        event.key === "Enter" &&
        !event.shiftKey
    ) {

        event.preventDefault();

        sendMessage();

    }
}


// ==================================================
// CREATE LOCAL MEDIA
// ==================================================

async function createLocalStream(video = true) {

    try {

        if (
            !navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia
        ) {

            alert(
                "Camera and microphone are not available in this browser."
            );

            return null;
        }


        const constraints = {

            audio: {

                echoCancellation: true,

                noiseSuppression: true,

                autoGainControl: true

            },

            video: video
                ? {

                    facingMode: "user",

                    width: {
                        ideal: 1280
                    },

                    height: {
                        ideal: 720
                    },

                    frameRate: {
                        ideal: 30
                    }

                }
                : false

        };


        localStream =
            await navigator.mediaDevices
                .getUserMedia(
                    constraints
                );


        console.log(
            "Local media obtained:",
            localStream.getTracks()
        );


        return localStream;


    } catch (error) {

        console.error(
            "Media permission error:",
            error
        );


        if (
            error.name ===
            "NotAllowedError"
        ) {

            alert(
                "Camera/microphone permission was denied. Please allow Camera and Microphone for HK Meet in Chrome settings."
            );

        } else if (
            error.name ===
            "NotFoundError"
        ) {

            alert(
                "Camera or microphone was not found on this device."
            );

        } else {

            alert(
                "Could not access camera/microphone: " +
                error.message
            );

        }


        return null;

    }
}


// ==================================================
// CREATE PEER CONNECTION
// ==================================================

function createPeerConnection() {

    pendingRemoteCandidates = [];


    peerConnection =
        new RTCPeerConnection(
            rtcConfiguration
        );


    remoteStream =
        new MediaStream();


    peerConnection.ontrack =
        event => {

            console.log(
                "Remote track received:",
                event.track.kind
            );


            if (event.track) {

                const alreadyAdded =
                    remoteStream
                        .getTracks()
                        .some(
                            track =>
                                track.id ===
                                event.track.id
                        );


                if (!alreadyAdded) {

                    remoteStream.addTrack(
                        event.track
                    );

                }

            }


            attachRemoteMedia();


            // Try to start playback immediately.
            playRemoteMedia();

        };


    peerConnection.onconnectionstatechange =
        () => {

            if (!peerConnection) {
                return;
            }


            const state =
                peerConnection.connectionState;


            console.log(
                "WebRTC connection:",
                state
            );


            if (state === "connected") {

                updateCallStatus(
                    "connected"
                );

            }


            if (state === "disconnected") {

                console.log(
                    "WebRTC temporarily disconnected."
                );

            }


            if (state === "failed") {

                console.error(
                    "WebRTC connection failed."
                );


                // Do not immediately destroy everything.
                // ICE may recover.
                setTimeout(
                    () => {

                        if (
                            peerConnection &&
                            peerConnection.connectionState ===
                                "failed"
                        ) {

                            alert(
                                "Call connection failed. Please try calling again."
                            );

                            endCall();

                        }

                    },
                    3000
                );

            }


            if (state === "closed") {

                cleanupCall(false);

            }

        };


    peerConnection.oniceconnectionstatechange =
        () => {

            if (!peerConnection) {
                return;
            }


            console.log(
                "ICE state:",
                peerConnection.iceConnectionState
            );

        };


    return peerConnection;
}


// ==================================================
// ATTACH REMOTE MEDIA
// ==================================================

function attachRemoteMedia() {

    if (!remoteStream) {
        return;
    }


    const remoteVideo =
        document.getElementById(
            "remoteVideo"
        );


    const remoteAudio =
        document.getElementById(
            "remoteAudio"
        );


    if (remoteVideo) {

        remoteVideo.srcObject =
            remoteStream;

    }


    if (remoteAudio) {

        remoteAudio.srcObject =
            remoteStream;

    }

}


// ==================================================
// PLAY REMOTE MEDIA
// ==================================================

async function playRemoteMedia() {

    try {

        const remoteVideo =
            document.getElementById(
                "remoteVideo"
            );


        const remoteAudio =
            document.getElementById(
                "remoteAudio"
            );


        if (
            remoteVideo &&
            remoteVideo.srcObject
        ) {

            remoteVideo.muted = false;

            await remoteVideo.play();

        }


        if (
            remoteAudio &&
            remoteAudio.srcObject
        ) {

            remoteAudio.muted = false;

            await remoteAudio.play();

        }

    } catch (error) {

        console.warn(
            "Remote media autoplay issue:",
            error
        );

    }

}


// ==================================================
// ADD LOCAL TRACKS
// ==================================================

function addLocalTracks() {

    if (
        !peerConnection ||
        !localStream
    ) {

        return;

    }


    localStream
        .getTracks()
        .forEach(
            track => {

                peerConnection.addTrack(
                    track,
                    localStream
                );

            }
        );

}


// ==================================================
// STOP LOCAL STREAM
// ==================================================

function stopLocalStream() {

    if (localStream) {

        localStream
            .getTracks()
            .forEach(
                track => {

                    try {
                        track.stop();
                    } catch (e) {}

                }
            );


        localStream =
            null;

    }

}


// ==================================================
// CLOSE PEER
// ==================================================

function closePeerConnection() {

    if (peerConnection) {

        peerConnection.ontrack =
            null;

        peerConnection.onicecandidate =
            null;

        peerConnection.onconnectionstatechange =
            null;

        peerConnection.oniceconnectionstatechange =
            null;


        try {
            peerConnection.close();
        } catch (e) {}


        peerConnection =
            null;

    }


    remoteStream =
        null;

    pendingRemoteCandidates = [];

}


// ==================================================
// SHOW CALL SCREEN
// ==================================================

function showCallScreen(
    userId,
    name,
    type
) {

    stopMessageListener();
    stopChatListListener();


    const isVideo =
        type === "Video Call";


    app.innerHTML = `

        <div
            class="video-screen"
            style="
                position:relative;
                min-height:100vh;
                height:100vh;
                background:#111;
                color:white;
                overflow:hidden;
            "
        >

            ${
                isVideo
                    ? `

                        <video
                            id="remoteVideo"
                            autoplay
                            playsinline
                            style="
                                width:100%;
                                height:100%;
                                object-fit:cover;
                                background:#000;
                            "
                        ></video>

                        <video
                            id="localVideo"
                            autoplay
                            muted
                            playsinline
                            style="
                                position:absolute;
                                top:20px;
                                right:20px;
                                width:110px;
                                height:150px;
                                object-fit:cover;
                                border-radius:12px;
                                background:#222;
                                border:2px solid white;
                                z-index:5;
                            "
                        ></video>

                    `
                    : `

                        <audio
                            id="remoteAudio"
                            autoplay
                        ></audio>

                        <div
                            style="
                                display:flex;
                                flex-direction:column;
                                align-items:center;
                                justify-content:center;
                                height:75vh;
                            "
                        >

                            <div
                                class="video-avatar"
                            >
                                ${escapeHTML(
                                    name
                                        .charAt(0)
                                        .toUpperCase()
                                )}
                            </div>

                            <h2>
                                ${escapeHTML(name)}
                            </h2>

                            <p>
                                ${escapeHTML(type)}
                            </p>

                            <p
                                id="callStatus"
                                style="
                                    opacity:.7;
                                "
                            >
                                Calling...
                            </p>

                        </div>

                    `
            }


            ${
                isVideo
                    ? `

                        <div
                            style="
                                position:absolute;
                                top:20px;
                                left:20px;
                                background:rgba(0,0,0,.55);
                                padding:8px 12px;
                                border-radius:10px;
                                z-index:5;
                            "
                        >
                            ${escapeHTML(name)}
                        </div>

                        <div
                            id="callStatus"
                            style="
                                position:absolute;
                                top:65px;
                                left:20px;
                                background:rgba(0,0,0,.55);
                                padding:6px 10px;
                                border-radius:8px;
                                z-index:5;
                                font-size:13px;
                            "
                        >
                            Calling...
                        </div>

                    `
                    : ""
            }


            <div
                class="call-controls"
                style="
                    position:absolute;
                    bottom:30px;
                    left:0;
                    right:0;
                    display:flex;
                    justify-content:center;
                    gap:15px;
                    z-index:10;
                "
            >

                <button
                    id="muteButton"
                    class="control"
                    onclick="toggleMute()"
                >
                    🎤
                </button>


                ${
                    isVideo
                        ? `

                            <button
                                id="cameraButton"
                                class="control"
                                onclick="toggleCamera()"
                            >
                                📷
                            </button>

                        `
                        : ""
                }


                <button
                    class="control end"
                    onclick="endCall()"
                >
                    ☎
                </button>

            </div>

        </div>

    `;


    if (isVideo) {

        const localVideo =
            document.getElementById(
                "localVideo"
            );


        if (
            localVideo &&
            localStream
        ) {

            localVideo.srcObject =
                localStream;


            localVideo.play()
                .catch(
                    error =>
                        console.warn(
                            "Local video play:",
                            error
                        )
                );

        }

    }


    // Attach remote stream if tracks
    // already arrived.
    attachRemoteMedia();

    playRemoteMedia();

}


// ==================================================
// UPDATE CALL STATUS TEXT
// ==================================================

function updateCallScreenStatus(
    text
) {

    const status =
        document.getElementById(
            "callStatus"
        );


    if (status) {

        status.textContent =
            text;

    }

}


// ==================================================
// UPDATE FIREBASE CALL STATUS
// ==================================================

async function updateCallStatus(
    status
) {

    if (!currentCallSessionId) {
        return;
    }


    try {

        await updateDoc(
            doc(
                db,
                "callSessions",
                currentCallSessionId
            ),
            {
                status:
                    status
            }
        );


    } catch (error) {

        console.error(
            "Call status update error:",
            error
        );

    }

}


// ==================================================
// START REAL CALL
// ==================================================

async function startRealCall(
    userId,
    name,
    type,
    video
) {

    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    if (
        peerConnection ||
        currentCallSessionId
    ) {

        alert(
            "You are already in a call."
        );

        return;
    }


    currentCallType =
        type;

    currentCallRemoteUserId =
        userId;

    currentCallRemoteName =
        name;

    isEndingCall =
        false;


    // ==============================================
    // GET LOCAL CAMERA / MICROPHONE
    // ==============================================

    const stream =
        await createLocalStream(
            video
        );


    if (!stream) {
        return;
    }


    // ==============================================
    // CREATE PEER
    // ==============================================

    createPeerConnection();

    addLocalTracks();


    // ==============================================
    // SHOW CALL SCREEN
    // ==============================================

    showCallScreen(
        userId,
        name,
        type
    );


    // ==============================================
    // CREATE CALL SESSION FIRST
    // ==============================================

    let signalRef;


    try {

        signalRef =
            await addDoc(
                collection(
                    db,
                    "callSessions"
                ),
                {

                    callerId:
                        user.uid,

                    receiverId:
                        userId,

                    callerName:
                        userName,

                    receiverName:
                        name,

                    type:
                        type,

                    status:
                        "ringing",

                    createdAt:
                        serverTimestamp()

                }
            );


        currentCallSessionId =
            signalRef.id;


    } catch (error) {

        console.error(
            "Create call session error:",
            error
        );


        cleanupCall(false);

        handleFirebaseError(error);

        return;

    }


    // ==============================================
    // SAVE CALL HISTORY
    // ==============================================

    try {

        await addDoc(
            collection(
                db,
                "users",
                user.uid,
                "calls"
            ),
            {

                otherUserId:
                    userId,

                otherUserName:
                    name,

                type:
                    type,

                createdAt:
                    serverTimestamp(),

                status:
                    "ringing"

            }
        );

    } catch (error) {

        console.error(
            "Caller call history error:",
            error
        );

    }


    // ==============================================
    // CALLER ICE
    // ==============================================

    peerConnection.onicecandidate =
        async event => {

            if (
                !event.candidate ||
                !currentCallSessionId
            ) {

                return;
            }


            try {

                await addDoc(
                    collection(
                        db,
                        "callSessions",
                        currentCallSessionId,
                        "callerCandidates"
                    ),
                    event.candidate.toJSON()
                );


            } catch (error) {

                console.error(
                    "Caller ICE error:",
                    error
                );

            }

        };


    // ==============================================
    // LISTEN FOR ANSWER
    // ==============================================

    listenForCallAnswer(
        currentCallSessionId
    );


    // ==============================================
    // CREATE OFFER
    // ==============================================

    try {

        const offer =
            await peerConnection
                .createOffer({

                    offerToReceiveAudio: true,

                    offerToReceiveVideo:
                        video

                });


        await peerConnection
            .setLocalDescription(
                offer
            );


        await updateDoc(
            signalRef,
            {

                offer: {

                    type:
                        offer.type,

                    sdp:
                        offer.sdp

                }

            }
        );


        updateCallScreenStatus(
            "Ringing..."
        );


        console.log(
            "WebRTC offer sent."
        );


    } catch (error) {

        console.error(
            "Offer creation error:",
            error
        );


        await endCall();

    }

}


// ==================================================
// LISTEN FOR CALL ANSWER
// ==================================================

function listenForCallAnswer(
    callId
) {

    if (unsubscribeCallSignal) {

        unsubscribeCallSignal();

        unsubscribeCallSignal =
            null;

    }


    const callRef =
        doc(
            db,
            "callSessions",
            callId
        );


    unsubscribeCallSignal =
        onSnapshot(
            callRef,

            async snapshot => {

                if (!snapshot.exists()) {
                    return;
                }


                const data =
                    snapshot.data();


                // ==========================================
                // ANSWER RECEIVED
                // ==========================================

                if (
                    data.answer &&
                    peerConnection &&
                    !peerConnection.currentRemoteDescription
                ) {

                    try {

                        await peerConnection
                            .setRemoteDescription(
                                new RTCSessionDescription(
                                    data.answer
                                )
                            );


                        console.log(
                            "Answer received."
                        );


                        await flushPendingRemoteCandidates();


                        attachRemoteMedia();

                        playRemoteMedia();


                        updateCallScreenStatus(
                            "Connected"
                        );


                    } catch (error) {

                        console.error(
                            "Set answer error:",
                            error
                        );

                    }

                }


                // ==========================================
                // ACCEPTED
                // ==========================================

                if (
                    data.status ===
                    "accepted"
                ) {

                    updateCallScreenStatus(
                        "Connecting..."
                    );

                }


                // ==========================================
                // CONNECTED
                // ==========================================

                if (
                    data.status ===
                    "connected"
                ) {

                    updateCallScreenStatus(
                        "Connected"
                    );

                }


                // ==========================================
                // REJECTED
                // ==========================================

                if (
                    data.status ===
                    "rejected"
                ) {

                    alert(
                        "Call declined."
                    );


                    cleanupCall(false);

                    showHome();

                    return;

                }


                // ==========================================
                // ENDED
                // ==========================================

                if (
                    data.status ===
                    "ended"
                ) {

                    updateCallScreenStatus(
                        "Call ended"
                    );


                    cleanupCall(false);

                    showHome();

                    return;

                }

            },

            error => {

                console.error(
                    "Call signal listener error:",
                    error
                );

            }
        );


    listenForRemoteCandidates(
        callId,
        "calleeCandidates"
    );

}


// ==================================================
// LISTEN FOR REMOTE ICE CANDIDATES
// ==================================================

function listenForRemoteCandidates(
    callId,
    collectionName
) {

    if (unsubscribeRemoteCandidates) {

        unsubscribeRemoteCandidates();

        unsubscribeRemoteCandidates =
            null;

    }


    const candidatesRef =
        collection(
            db,
            "callSessions",
            callId,
            collectionName
        );


    unsubscribeRemoteCandidates =
        onSnapshot(
            candidatesRef,

            snapshot => {

                snapshot.docChanges()
                    .forEach(
                        async change => {

                            if (
                                change.type !==
                                "added"
                            ) {

                                return;
                            }


                            if (!peerConnection) {
                                return;
                            }


                            const data =
                                change.doc.data();


                            try {

                                if (
                                    peerConnection
                                        .remoteDescription
                                ) {

                                    await peerConnection
                                        .addIceCandidate(
                                            new RTCIceCandidate(
                                                data
                                            )
                                        );


                                    console.log(
                                        "Remote ICE candidate added."
                                    );


                                } else {

                                    // Save it until
                                    // remote description exists.

                                    pendingRemoteCandidates
                                        .push(data);


                                    console.log(
                                        "ICE candidate queued."
                                    );

                                }


                            } catch (error) {

                                console.error(
                                    "Add remote ICE error:",
                                    error
                                );

                            }

                        }
                    );

            },

            error => {

                console.error(
                    "Remote ICE listener error:",
                    error
                );

            }
        );

}


// ==================================================
// FLUSH QUEUED ICE CANDIDATES
// ==================================================

async function flushPendingRemoteCandidates() {

    if (
        !peerConnection ||
        !peerConnection.remoteDescription
    ) {

        return;

    }


    if (
        pendingRemoteCandidates.length ===
        0
    ) {

        return;

    }


    const candidates =
        [...pendingRemoteCandidates];


    pendingRemoteCandidates = [];


    for (
        const candidateData
        of candidates
    ) {

        try {

            await peerConnection
                .addIceCandidate(
                    new RTCIceCandidate(
                        candidateData
                    )
                );


            console.log(
                "Queued ICE candidate added."
            );


        } catch (error) {

            console.error(
                "Queued ICE error:",
                error
            );

        }

    }

}


// ==================================================
// VOICE CALL
// ==================================================

async function startVoiceCall(
    userId,
    name
) {

    await startRealCall(
        userId,
        name,
        "Voice Call",
        false
    );

}


// ==================================================
// VIDEO CALL
// ==================================================

async function startVideoCall(
    userId,
    name
) {

    await startRealCall(
        userId,
        name,
        "Video Call",
        true
    );

}


// ==================================================
// TOGGLE MUTE
// ==================================================

function toggleMute() {

    if (!localStream) {
        return;
    }


    const audioTracks =
        localStream.getAudioTracks();


    if (
        audioTracks.length ===
        0
    ) {

        alert(
            "No microphone track is available."
        );

        return;

    }


    audioTracks.forEach(
        track => {

            track.enabled =
                !track.enabled;

        }
    );


    const button =
        document.getElementById(
            "muteButton"
        );


    if (button) {

        const enabled =
            audioTracks.some(
                track =>
                    track.enabled
            );


        button.innerHTML =
            enabled
                ? "🎤"
                : "🔇";

    }

}


// ==================================================
// TOGGLE CAMERA
// ==================================================

function toggleCamera() {

    if (!localStream) {
        return;
    }


    const videoTracks =
        localStream.getVideoTracks();


    if (
        videoTracks.length ===
        0
    ) {

        alert(
            "No camera track is available."
        );

        return;

    }


    videoTracks.forEach(
        track => {

            track.enabled =
                !track.enabled;

        }
    );


    const button =
        document.getElementById(
            "cameraButton"
        );


    if (button) {

        const enabled =
            videoTracks.some(
                track =>
                    track.enabled
            );


        button.innerHTML =
            enabled
                ? "📷"
                : "🚫";

    }

}


// ==================================================
// CLEANUP CALL
// ==================================================

function cleanupCall(
    updateFirebase = true
) {

    const callId =
        currentCallSessionId;


    if (unsubscribeCallSignal) {

        unsubscribeCallSignal();

        unsubscribeCallSignal =
            null;

    }


    if (unsubscribeRemoteCandidates) {

        unsubscribeRemoteCandidates();

        unsubscribeRemoteCandidates =
            null;

    }


    stopLocalStream();

    closePeerConnection();


    if (
        updateFirebase &&
        callId
    ) {

        updateDoc(
            doc(
                db,
                "callSessions",
                callId
            ),
            {

                status:
                    "ended"

            }
        ).catch(
            error => {

                console.error(
                    "End call update error:",
                    error
                );

            }
        );

    }


    currentCallSessionId =
        null;

    currentCallType =
        null;

    currentCallRemoteUserId =
        null;

    currentCallRemoteName =
        "";

    pendingRemoteCandidates = [];

}


// ==================================================
// END CALL
// ==================================================

async function endCall() {

    if (isEndingCall) {
        return;
    }


    isEndingCall =
        true;


    const callId =
        currentCallSessionId;


    // IMPORTANT:
    // Tell the other person BEFORE local cleanup.

    if (callId) {

        try {

            await updateDoc(
                doc(
                    db,
                    "callSessions",
                    callId
                ),
                {

                    status:
                        "ended"

                }
            );


        } catch (error) {

            console.error(
                "End call Firebase error:",
                error
            );

        }

    }


    cleanupCall(false);


    isEndingCall =
        false;


    showHome();

}


// ==================================================
// INCOMING CALL LISTENER
// ==================================================

function listenForIncomingCalls() {

    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    if (unsubscribeIncomingCall) {

        unsubscribeIncomingCall();

        unsubscribeIncomingCall =
            null;

    }


    const callsRef =
        collection(
            db,
            "callSessions"
        );


    const q =
        query(
            callsRef,
            where(
                "receiverId",
                "==",
                user.uid
            ),
            where(
                "status",
                "==",
                "ringing"
            )
        );


    unsubscribeIncomingCall =
        onSnapshot(
            q,

            snapshot => {

                snapshot.docChanges()
                    .forEach(
                        change => {

                            if (
                                change.type !==
                                "added"
                            ) {

                                return;

                            }


                            if (
                                peerConnection ||
                                currentCallSessionId
                            ) {

                                return;

                            }


                            const data =
                                change.doc.data();


                            showIncomingCall(
                                change.doc.id,
                                data
                            );

                        }
                    );

            },

            error => {

                console.error(
                    "Incoming call listener error:",
                    error
                );

            }
        );

}


// ==================================================
// INCOMING CALL SCREEN
// ==================================================

function showIncomingCall(
    callId,
    callData
) {

    if (
        peerConnection ||
        currentCallSessionId
    ) {

        return;

    }


    const callerName =
        callData.callerName ||
        "HK Meet User";


    const type =
        callData.type ||
        "Voice Call";


    app.innerHTML = `

        <div class="container">

            <div class="large-avatar">

                ${escapeHTML(
                    callerName
                        .charAt(0)
                        .toUpperCase()
                )}

            </div>

            <h2>
                ${escapeHTML(callerName)}
            </h2>

            <p>
                Incoming ${escapeHTML(type)}
            </p>


            <button
                onclick="acceptIncomingCall(
                    '${escapeAttribute(callId)}'
                )"
            >
                📞 Accept
            </button>


            <button
                class="secondary"
                onclick="rejectIncomingCall(
                    '${escapeAttribute(callId)}'
                )"
            >
                ❌ Decline
            </button>

        </div>

    `;

}


// ==================================================
// ACCEPT INCOMING CALL
// ==================================================

async function acceptIncomingCall(
    callId
) {

    const user =
        auth.currentUser;


    if (!user) {
        return;
    }


    try {

        const callRef =
            doc(
                db,
                "callSessions",
                callId
            );


        const callSnap =
            await getDoc(callRef);


        if (!callSnap.exists()) {

            alert(
                "Call no longer exists."
            );

            showHome();

            return;

        }


        const callData =
            callSnap.data();


        if (
            callData.status !==
            "ringing"
        ) {

            alert(
                "This call is no longer available."
            );

            showHome();

            return;

        }


        const isVideo =
            callData.type ===
            "Video Call";


        currentCallSessionId =
            callId;

        currentCallType =
            callData.type;

        currentCallRemoteUserId =
            callData.callerId;

        currentCallRemoteName =
            callData.callerName ||
            "HK Meet User";

        isEndingCall =
            false;


        // ==============================================
        // GET CAMERA / MICROPHONE
        // ==============================================

        const stream =
            await createLocalStream(
                isVideo
            );


        if (!stream) {

            currentCallSessionId =
                null;

            return;

        }


        // ==============================================
        // CREATE PEER
        // ==============================================

        createPeerConnection();

        addLocalTracks();


        showCallScreen(
            callData.callerId,
            callData.callerName,
            callData.type
        );


        // ==============================================
        // CALLEE ICE
        // ==============================================

        peerConnection.onicecandidate =
            async event => {

                if (
                    !event.candidate ||
                    !currentCallSessionId
                ) {

                    return;

                }


                try {

                    await addDoc(
                        collection(
                            db,
                            "callSessions",
                            currentCallSessionId,
                            "calleeCandidates"
                        ),
                        event.candidate.toJSON()
                    );


                } catch (error) {

                    console.error(
                        "Callee ICE error:",
                        error
                    );

                }

            };


        // ==============================================
        // LISTEN FOR CALLER ICE
        // ==============================================

        listenForRemoteCandidates(
            callId,
            "callerCandidates"
        );


        // ==============================================
        // OFFER
        // ==============================================

        let offer =
            callData.offer;


        // Sometimes the user accepts extremely
        // quickly before the caller's offer is saved.
        // Wait a little and check again.

        if (!offer) {

            for (
                let attempt = 0;
                attempt < 10;
                attempt++
            ) {

                await new Promise(
                    resolve =>
                        setTimeout(
                            resolve,
                            500
                        )
                );


                const retrySnap =
                    await getDoc(callRef);


                if (
                    retrySnap.exists()
                ) {

                    const retryData =
                        retrySnap.data();


                    if (
                        retryData.offer
                    ) {

                        offer =
                            retryData.offer;

                        break;

                    }

                }

            }

        }


        if (!offer) {

            alert(
                "Call offer was not received. Please try again."
            );

            cleanupCall(false);

            showHome();

            return;

        }


        // ==============================================
        // SET REMOTE OFFER
        // ==============================================

        await peerConnection
            .setRemoteDescription(
                new RTCSessionDescription(
                    offer
                )
            );


        console.log(
            "Remote offer set."
        );


        // ==============================================
        // ADD ANY QUEUED ICE
        // ==============================================

        await flushPendingRemoteCandidates();


        // ==============================================
        // CREATE ANSWER
        // ==============================================

        const answer =
            await peerConnection
                .createAnswer({

                    offerToReceiveAudio:
                        true,

                    offerToReceiveVideo:
                        isVideo

                });


        await peerConnection
            .setLocalDescription(
                answer
            );


        // ==============================================
        // SEND ANSWER
        // ==============================================

        await updateDoc(
            callRef,
            {

                status:
                    "accepted",

                answer: {

                    type:
                        answer.type,

                    sdp:
                        answer.sdp

                }

            }
        );


        // ==============================================
        // SAVE HISTORY
        // ==============================================

        await saveCallHistory(
            callData.callerId,
            callData.callerName,
            callData.type
        );


        updateCallScreenStatus(
            "Connecting..."
        );


        console.log(
            "Call accepted and answer sent."
        );


    } catch (error) {

        console.error(
            "Accept call error:",
            error
        );


        cleanupCall(false);

        handleFirebaseError(error);

    }

}


// ==================================================
// REJECT INCOMING CALL
// ==================================================

async function rejectIncomingCall(
    callId
) {

    try {

        await updateDoc(
            doc(
                db,
                "callSessions",
                callId
            ),
            {

                status:
                    "rejected"

            }
        );


        showHome();


    } catch (error) {

        console.error(
            "Reject call error:",
            error
        );


        handleFirebaseError(error);

    }

}


// ==================================================
// PROFILE
// ==================================================

function showProfile() {

    const user =
        auth.currentUser;


    if (!user) {

        showWelcome();

        return;

    }


    stopChatListListener();


    app.innerHTML = `

        <div class="container">

            <button
                class="back"
                onclick="showHome()"
            >
                ← Back
            </button>

            <div class="logo">
                HK Meet
            </div>

            <div class="large-avatar">

                ${
                    userName
                        ? escapeHTML(
                            userName
                                .charAt(0)
                                .toUpperCase()
                        )
                        : "U"
                }

            </div>

            <h2>
                ${escapeHTML(
                    userName ||
                    "HK Meet User"
                )}
            </h2>

            <p class="small">
                Verified account ✅
            </p>

            <button
                onclick="showEditName()"
            >
                ✏️ Change Name
            </button>

            <button
                class="secondary"
                onclick="logout()"
            >
                Logout
            </button>

        </div>

    `;

}


// ==================================================
// EDIT NAME
// ==================================================

function showEditName() {

    app.innerHTML = `

        <div class="container">

            <button
                class="back"
                onclick="showProfile()"
            >
                ← Back
            </button>

            <div class="logo">
                HK Meet
            </div>

            <h2>
                Change Name
            </h2>

            <input
                type="text"
                id="newName"
                value="${escapeAttribute(userName)}"
                placeholder="Your name"
                maxlength="40"
            >

            <button
                onclick="changeName()"
            >
                Save Name
            </button>

        </div>

    `;

}


// ==================================================
// CHANGE NAME
// ==================================================

async function changeName() {

    const input =
        document.getElementById(
            "newName"
        );


    if (!input) {
        return;
    }


    const newName =
        input.value.trim();


    if (newName === "") {

        alert(
            "Please enter your name."
        );

        return;
    }


    if (newName.length < 2) {

        alert(
            "Name must contain at least 2 characters."
        );

        return;
    }


    const user =
        auth.currentUser;


    if (!user) {

        showWelcome();

        return;

    }


    try {

        await updateProfile(
            user,
            {
                displayName:
                    newName
            }
        );


        await setDoc(
            doc(
                db,
                "users",
                user.uid
            ),
            {

                name:
                    newName,

                nameLower:
                    newName.toLowerCase()

            },
            {
                merge:
                    true
            }
        );


        userName =
            newName;


        alert(
            "Your name has been changed successfully! ✅"
        );


        showProfile();


    } catch (error) {

        console.error(
            "Name change error:",
            error
        );


        handleFirebaseError(error);

    }

}


// ==================================================
// LOGOUT
// ==================================================

async function logout() {

    try {

        if (
            peerConnection ||
            currentCallSessionId
        ) {

            await endCall();

        }


        stopMessageListener();

        stopChatListListener();


        if (unsubscribeIncomingCall) {

            unsubscribeIncomingCall();

            unsubscribeIncomingCall =
                null;

        }


        await signOut(auth);


        userName = "";

        userContact = "";

        currentChatId = null;

        currentChatUserId = null;

        currentChatUserName = "";


        showWelcome();


    } catch (error) {

        console.error(error);


        alert(
            "Could not log out."
        );

    }

}


// ==================================================
// FIREBASE AUTH STATE
// ==================================================

onAuthStateChanged(
    auth,

    async user => {

        if (!user) {

            stopMessageListener();

            stopChatListListener();


            if (unsubscribeIncomingCall) {

                unsubscribeIncomingCall();

                unsubscribeIncomingCall =
                    null;

            }


            showWelcome();

            return;

        }


        try {

            await user.reload();

        } catch (error) {

            console.error(
                "User reload error:",
                error
            );

        }


        if (user.emailVerified) {

            await loadCurrentUserProfile();


            listenForIncomingCalls();


            showHome();


        } else {

            userContact =
                user.email || "";


            userName =
                user.displayName || "";


            stopChatListListener();


            showVerification();

        }

    }
);


// ==================================================
// FIREBASE ERROR HANDLER
// ==================================================

function handleFirebaseError(
    error
) {

    let message =
        "Something went wrong.";


    switch (error.code) {

        case "auth/email-already-in-use":

            message =
                "This email is already registered.";

            break;


        case "auth/invalid-email":

            message =
                "Please enter a valid email address.";

            break;


        case "auth/weak-password":

            message =
                "Password must be at least 6 characters.";

            break;


        case "auth/invalid-credential":

        case "auth/wrong-password":

        case "auth/user-not-found":

            message =
                "Incorrect email or password.";

            break;


        case "auth/too-many-requests":

            message =
                "Too many attempts. Please try again later.";

            break;


        case "permission-denied":

        case "firestore/permission-denied":

            message =
                "Firebase permissions are blocking this action.";

            break;


        default:

            console.error(
                "Firebase error:",
                error
            );


            message =
                error.message ||
                "Something went wrong.";

    }


    alert(message);

}


// ==================================================
// MAKE FUNCTIONS AVAILABLE TO HTML
// ==================================================

window.showWelcome =
    showWelcome;

window.acceptIncomingCall =
    acceptIncomingCall;

window.rejectIncomingCall =
    rejectIncomingCall;

window.showAccount =
    showAccount;

window.createAccount =
    createAccount;

window.showVerification =
    showVerification;

window.checkVerification =
    checkVerification;

window.resendVerification =
    resendVerification;

window.showLogin =
    showLogin;

window.login =
    login;

window.showHome =
    showHome;

window.showChats =
    showChats;

window.showCalls =
    showCalls;

window.showContacts =
    showContacts;

window.loadContacts =
    loadContacts;

window.showSearch =
    showSearch;

window.findContact =
    findContact;

window.handleSearchKey =
    handleSearchKey;

window.showContactActions =
    showContactActions;

window.openOrCreateChat =
    openOrCreateChat;

window.openChat =
    openChat;

window.sendMessage =
    sendMessage;

window.handleMessageKey =
    handleMessageKey;

window.startVoiceCall =
    startVoiceCall;

window.startVideoCall =
    startVideoCall;

window.showCallScreen =
    showCallScreen;

window.toggleMute =
    toggleMute;

window.toggleCamera =
    toggleCamera;

window.endCall =
    endCall;

window.showProfile =
    showProfile;

window.showEditName =
    showEditName;

window.changeName =
    changeName;

window.logout =
    logout;