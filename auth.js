// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyBMI-AIQLMi8hYVqlh6lJ1zG9ozZ0o7Qdg",
    authDomain: "ai-sports-tracker-ee0be.firebaseapp.com",
    projectId: "ai-sports-tracker-ee0be",
    storageBucket: "ai-sports-tracker-ee0be.firebasestorage.app",
    messagingSenderId: "297284834223",
    appId: "1:297284834223:web:130d656a2197eee168155a"
};

// Initialize Firebase
let app, auth, db;
try {
    app = firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();
} catch (error) {
    console.warn("Firebase already loaded globally or config error: " + error);
}

// Global Routing
if (auth) {
    auth.onAuthStateChanged((user) => {
        const path = window.location.pathname;
        const isIndex = path.includes("index.html") || path.endsWith("/");
        const isProtected = path.includes("dashboard.html") || path.includes("app.html");

        if (user) {
            // Logged in
            if (isIndex) {
                window.location.href = "dashboard.html"; // Auto redirect to dashboard
            }
            // Bind user email for navbar if it exists
            const emailEl = document.getElementById("user-email");
            if (emailEl) emailEl.innerText = user.email;
        } else {
            // Not logged in
            if (isProtected) {
                window.location.href = "index.html"; // Kick back to login
            }
        }
    });
}

// Global Event Listeners
document.addEventListener("DOMContentLoaded", () => {
    // Logout Logic
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            if (auth) auth.signOut();
        });
    }

    // Forms Logic
    const toggleBtn = document.getElementById("toggle-auth");
    const formTitle = document.getElementById("form-title");
    const authBtn = document.getElementById("auth-btn");
    const errorMsg = document.getElementById("error-message");

    const emailInput = document.getElementById("email");
    const passInput = document.getElementById("password");
    const userInput = document.getElementById("username"); // New username field

    let isLogin = true;

    if (toggleBtn) {
        const toggleAuthUI = (e) => {
            if (e) e.preventDefault();
            isLogin = !isLogin;
            formTitle.innerText = isLogin ? "Login" : "Register";
            authBtn.innerText = isLogin ? "Login" : "Register";

            // Toggle username visibility
            if (userInput) {
                if (isLogin) {
                    userInput.classList.add("hidden");
                } else {
                    userInput.classList.remove("hidden");
                }
            }

            const pElement = document.querySelector(".toggle-text");
            if (pElement) {
                pElement.innerHTML = isLogin ?
                    `Don't have an account? <span id="toggle-auth" style="color:var(--primary);cursor:pointer;">Register</span>` :
                    `Already have an account? <span id="toggle-auth" style="color:var(--primary);cursor:pointer;">Login</span>`;

                // Rebind event listener after innerHTML
                document.getElementById("toggle-auth").addEventListener("click", toggleAuthUI);
            }
        };

        toggleBtn.addEventListener("click", toggleAuthUI);
    }

    if (authBtn) {
        authBtn.addEventListener("click", async () => {
            const email = emailInput.value.trim();
            const password = passInput.value.trim();
            const username = userInput ? userInput.value.trim().toLowerCase() : "";

            if (errorMsg) errorMsg.classList.add("hidden");

            if (!email || !password) {
                showError("Please fill in email and password.");
                return;
            }

            if (!isLogin && !username) {
                showError("A username is required for registration.");
                return;
            }

            try {
                if (isLogin) {
                    await auth.signInWithEmailAndPassword(email, password);
                } else {
                    // 1. Validate Username Uniqueness
                    const usersRef = db.collection("users");
                    const snapshot = await usersRef.where("username", "==", username).get();

                    if (!snapshot.empty) {
                        showError(`Username '${username}' is already taken.`);
                        return;
                    }

                    // 2. Create Auth User
                    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
                    const user = userCredential.user;

                    // 3. Create Persistent User Profile inside `users` collection
                    await db.collection("users").doc(user.uid).set({
                        email: user.email,
                        username: username,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                // Redirect happens via onAuthStateChanged globally
            } catch (error) {
                showError(error.message);
            }
        });
    }
});

function showError(msg) {
    const errorMsg = document.getElementById("error-message");
    if (errorMsg) {
        errorMsg.innerText = msg;
        errorMsg.classList.remove("hidden");
    }
}
