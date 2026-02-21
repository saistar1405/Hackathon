document.addEventListener("DOMContentLoaded", () => {
    // Wait for Auth State to resolve before fetching
    if (window.firebase && firebase.auth) {
        firebase.auth().onAuthStateChanged((user) => {
            if (user) {
                fetchUserProfile(user);
                fetchTodos(user);
            }
        });
    }

    // Bind Search Event
    const searchBtn = document.getElementById("search-btn");
    if (searchBtn) {
        searchBtn.addEventListener("click", searchUsers);
    }

    // Bind Feedback Event
    const feedbackBtn = document.getElementById("submit-feedback-btn");
    if (feedbackBtn) {
        feedbackBtn.addEventListener("click", submitFeedback);
    }

    // Bind Todo Events
    const addTodoBtn = document.getElementById("add-todo-btn");
    if (addTodoBtn) {
        addTodoBtn.addEventListener("click", addTodo);
    }

    const todoInput = document.getElementById("todo-input");
    if (todoInput) {
        todoInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") addTodo();
        });
    }
});

async function fetchUserProfile(user) {
    const db = firebase.firestore();
    const profileSection = document.getElementById("profile-section");
    const greetingEl = document.getElementById("profile-greeting");

    const totalSessionsEl = document.getElementById("stat-total-sessions");
    const statHighScoreEl = document.getElementById("stat-high-score");
    const lastActivityEl = document.getElementById("stat-last-activity");
    const resumeBtn = document.getElementById("resume-btn");

    try {
        // Fetch User Metadata
        const userDoc = await db.collection("users").doc(user.uid).get();
        let username = "Athlete";
        if (userDoc.exists) {
            username = userDoc.data().username || "Athlete";
        }
        greetingEl.innerText = `Welcome back, ${username}!`;
        profileSection.style.display = "block";

        const navUserEl = document.getElementById("nav-username");
        if (navUserEl) {
            navUserEl.innerText = `@${username}`;
        }

        // Fetch user's activities history
        const actsSnapshot = await db.collection("users").doc(user.uid).collection("activities")
            .orderBy("timestamp", "desc")
            .get();

        totalSessionsEl.innerText = actsSnapshot.size;

        if (!actsSnapshot.empty) {
            let maxScore = 0;
            let bestAct = "";
            let lastActData = null;
            const activityCounts = {};

            actsSnapshot.forEach(doc => {
                const data = doc.data();

                // Aggregate counts for pie chart
                const actType = data.activityType || 'other';
                activityCounts[actType] = (activityCounts[actType] || 0) + 1;

                // Track highest score globally
                if (data.score > maxScore) {
                    maxScore = data.score;
                    bestAct = data.activityType;
                }

                // Capture the first one (most recent)
                if (!lastActData) {
                    lastActData = data;
                }
            });

            // Trigger pie chart render
            renderActivityChart(activityCounts);

            if (statHighScoreEl) {
                const actNames = {
                    'pushups': 'Push-Ups',
                    'squats': 'Squats',
                    'palm': 'Palm Tracking',
                    'headnod': 'Head Nod',
                    'bicepcurls': 'Bicep Curls',
                    'lunges': 'Lunges'
                };
                const prettyBest = actNames[bestAct] || bestAct;
                statHighScoreEl.innerHTML = maxScore > 0 ? `${maxScore} <span style="font-size: 0.8rem; color: var(--text-light);">(${prettyBest})</span>` : "0";
            }

            // Update Last Activity UI
            if (lastActData) {
                const actNames = {
                    'pushups': 'Push-Ups',
                    'squats': 'Squats',
                    'palm': 'Palm Tracking',
                    'headnod': 'Head Nod'
                };
                const prettyAct = actNames[lastActData.activityType] || lastActData.activityType;

                let timeStr = "Recently";
                if (lastActData.timestamp) {
                    timeStr = lastActData.timestamp.toDate().toLocaleDateString();
                }

                lastActivityEl.innerText = `${prettyAct} - Score: ${lastActData.score} (${timeStr})`;

                // Show resume button
                resumeBtn.classList.remove("hidden");
                resumeBtn.onclick = () => {
                    window.location.href = `app.html?activity=${lastActData.activityType}`;
                };
            }

        } else {
            lastActivityEl.innerText = "No activities yet. Start a session!";

            // Show no data msg for chart
            const msgEl = document.getElementById("no-chart-data-msg");
            if (msgEl) msgEl.style.display = "block";
            const canvasEl = document.getElementById("activityPatternChart");
            if (canvasEl) canvasEl.style.display = "none";
        }

    } catch (error) {
        console.error("Error fetching user profile:", error);
        greetingEl.innerText = "Error loading profile.";
    }
}

// Global variable to keep track of chart instance so we can destroy/re-render
let activityPieChart = null;

function renderActivityChart(activityCounts) {
    const canvas = document.getElementById('activityPatternChart');
    const noDataMsg = document.getElementById('no-chart-data-msg');

    if (!canvas) return;

    if (Object.keys(activityCounts).length === 0) {
        canvas.style.display = 'none';
        if (noDataMsg) noDataMsg.style.display = 'block';
        return;
    } else {
        canvas.style.display = 'block';
        if (noDataMsg) noDataMsg.style.display = 'none';
    }

    const ctx = canvas.getContext('2d');

    // Mapping raw activity strings to clean display names
    const labelMapping = {
        'pushups': 'Push-Up Test',
        'squats': 'Squats Tracking',
        'palm': 'Palm Tracking',
        'headnod': 'Head Nod Counter',
        'bicepcurls': 'Bicep Curls',
        'lunges': 'Lunges'
    };

    // Brand color palette
    const colorMapping = {
        'pushups': '#00e676',      // primary green
        'squats': '#00b0ff',       // light blue
        'palm': '#ff9100',         // orange
        'headnod': '#d500f9',      // purple
        'bicepcurls': '#ff1744',   // red
        'lunges': '#ffea00',       // yellow
        'other': '#9e9e9e'         // grey
    };

    const labels = [];
    const dataVals = [];
    const bgColors = [];

    for (const [key, count] of Object.entries(activityCounts)) {
        labels.push(labelMapping[key] || 'Other');
        dataVals.push(count);
        bgColors.push(colorMapping[key] || colorMapping['other']);
    }

    if (activityPieChart) {
        activityPieChart.destroy();
    }

    activityPieChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: labels,
            datasets: [{
                data: dataVals,
                backgroundColor: bgColors,
                borderWidth: 1,
                borderColor: '#1a1a2e' // Match dashboard background
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#ffffff',
                        font: {
                            family: "'Inter', sans-serif",
                            size: 13
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.chart._metasets[context.datasetIndex].total;
                            const percentage = Math.round((value / total) * 100);
                            return `${label}: ${value} sessions (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

async function searchUsers() {
    const searchInput = document.getElementById("search-input").value.trim().toLowerCase();
    const resultsContainer = document.getElementById("search-results");
    const db = firebase.firestore();

    if (!searchInput) {
        resultsContainer.innerHTML = "<p style='color:var(--error);'>Please enter a username.</p>";
        resultsContainer.style.display = "block";
        return;
    }

    resultsContainer.innerHTML = "<p>Searching...</p>";
    resultsContainer.style.display = "block";

    try {
        const usersRef = db.collection("users");
        const querySnapshot = await usersRef.where("username", "==", searchInput).limit(1).get();

        if (querySnapshot.empty) {
            resultsContainer.innerHTML = `<p style='color:var(--error);'>No user found with username '${searchInput}'.</p>`;
            return;
        }

        const userDoc = querySnapshot.docs[0];
        const uid = userDoc.id;
        const userData = userDoc.data();

        // Fetch their public activity stats
        const actsSnapshot = await db.collection("users").doc(uid).collection("activities")
            .orderBy("timestamp", "desc")
            .limit(50) // look at most recent 50 to find their best
            .get();

        let maxPushups = 0;
        let maxSquats = 0;
        let totalActs = actsSnapshot.size;

        actsSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.activityType === "pushups" && data.score > maxPushups) maxPushups = data.score;
            if (data.activityType === "squats" && data.score > maxSquats) maxSquats = data.score;
        });

        // Render Public Result Card
        resultsContainer.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <h3 style="color: var(--primary); margin: 0;">@${userData.username}</h3>
                <button onclick="document.getElementById('search-results').style.display='none'" style="background: none; border: none; color: var(--text-muted); cursor: pointer;">✕</button>
            </div>
            <p style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 1rem;">Joined: ${userData.createdAt ? userData.createdAt.toDate().toLocaleDateString() : 'Unknown'}</p>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem;">
                <div>
                    <span style="font-size:0.7rem; color: var(--text-light);">Sessions</span>
                    <div style="font-size: 1rem; font-weight: bold;">${totalActs}</div>
                </div>
                <div>
                    <span style="font-size:0.7rem; color: var(--text-light);">Push-Ups</span>
                    <div style="font-size: 1rem; font-weight: bold;">${maxPushups}</div>
                </div>
                <div>
                    <span style="font-size:0.7rem; color: var(--text-light);">Squats</span>
                    <div style="font-size: 1rem; font-weight: bold;">${maxSquats}</div>
                </div>
            </div>
        `;

    } catch (e) {
        console.error("Search error:", e);
        resultsContainer.innerHTML = `
            <div style="display: flex; justify-content: space-between;">
                <p style='color:var(--error);'>An error occurred.</p>
                <button onclick="document.getElementById('search-results').style.display='none'" style="background: none; border: none; color: white; cursor: pointer;">✕</button>
            </div>
        `;
    }
}

async function submitFeedback() {
    const feedbackInput = document.getElementById("feedback-input");
    const feedbackMsg = document.getElementById("feedback-msg");
    const text = feedbackInput.value.trim();

    if (!text) {
        feedbackMsg.style.color = "var(--error)";
        feedbackMsg.innerText = "Please enter some feedback before submitting.";
        return;
    }

    feedbackMsg.style.color = "var(--text-light)";
    feedbackMsg.innerText = "Submitting...";

    try {
        const db = firebase.firestore();
        let uid = "anonymous";
        let email = "anonymous";

        if (window.firebase && firebase.auth().currentUser) {
            uid = firebase.auth().currentUser.uid;
            email = firebase.auth().currentUser.email;
        }

        await db.collection("feedback").add({
            uid: uid,
            email: email,
            message: text,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });

        feedbackInput.value = "";
        feedbackMsg.style.color = "#00e676"; // Green success
        feedbackMsg.innerText = "Thank you! Your feedback has been sent successfully.";

        // Clear success message after 5 seconds
        setTimeout(() => {
            feedbackMsg.innerText = "";
        }, 5000);

    } catch (error) {
        console.error("Error submitting feedback:", error);
        feedbackMsg.style.color = "var(--error)";
        feedbackMsg.innerText = "Failed to send feedback. Please try again later.";
    }
}

// --- Todo List Logic ---

async function fetchTodos(user) {
    const db = firebase.firestore();
    const todoList = document.getElementById("todo-list");

    try {
        db.collection("users").doc(user.uid).collection("todos")
            .orderBy("createdAt", "desc")
            .onSnapshot((snapshot) => {
                todoList.innerHTML = "";
                if (snapshot.empty) {
                    todoList.innerHTML = `<p style="text-align: center; color: var(--text-muted); font-style: italic;">No reminders yet. Add one above!</p>`;
                    return;
                }

                snapshot.forEach(doc => {
                    const data = doc.data();
                    const li = document.createElement("li");
                    li.style.display = "flex";
                    li.style.alignItems = "center";
                    li.style.justifyContent = "space-between";
                    li.style.padding = "1rem";
                    li.style.background = "rgba(255, 255, 255, 0.05)";
                    li.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                    li.style.borderRadius = "8px";
                    li.style.marginBottom = "0.8rem";
                    const isChecked = data.completed ? "checked" : "";
                    const textStyle = data.completed ? "text-decoration: line-through; color: var(--text-muted);" : "color: white;";
                    const iconColor = data.completed ? "var(--primary)" : "rgba(255,255,255,0.3)";

                    li.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 1rem; flex: 1; cursor: pointer;" onclick="toggleTodo('${doc.id}', ${!data.completed})">
                            <div style="width: 24px; height: 24px; border-radius: 50%; border: 2px solid ${iconColor}; display: flex; align-items: center; justify-content: center; background: ${data.completed ? 'var(--primary)' : 'transparent'}; transition: all 0.2s ease;">
                                ${data.completed ? '<span style="color: #000; font-size: 14px; font-weight: bold;">✓</span>' : ''}
                            </div>
                            <span style="${textStyle} font-size: 1.1rem; transition: all 0.2s ease;">${data.text}</span>
                        </div>
                        <button onclick="deleteTodo('${doc.id}')" style="background: rgba(255,23,68,0.1); border: 1px solid rgba(255,23,68,0.3); color: #ff1744; cursor: pointer; font-size: 1.1rem; padding: 0.4rem 0.8rem; border-radius: 6px; transition: all 0.2s ease;" onmouseover="this.style.background='rgba(255,23,68,0.2)'" onmouseout="this.style.background='rgba(255,23,68,0.1)'">Delete</button>
                    `;
                    todoList.appendChild(li);
                });
            });
    } catch (error) {
        console.error("Error fetching todos:", error);
    }
}

async function addTodo() {
    const todoInput = document.getElementById("todo-input");
    const text = todoInput.value.trim();
    if (!text) return;

    try {
        const user = firebase.auth().currentUser;
        if (!user) return;

        todoInput.disabled = true;

        const db = firebase.firestore();
        await db.collection("users").doc(user.uid).collection("todos").add({
            text: text,
            completed: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        todoInput.value = "";
    } catch (error) {
        console.error("Error adding todo:", error);
        alert("Failed to add reminder.");
    } finally {
        todoInput.disabled = false;
        todoInput.focus();
    }
}

// Made globally available for inline onclick attributes
window.toggleTodo = async function (todoId, newStatus) {
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;

        const db = firebase.firestore();
        await db.collection("users").doc(user.uid).collection("todos").doc(todoId).update({
            completed: newStatus
        });
    } catch (error) {
        console.error("Error updating todo:", error);
    }
};

window.deleteTodo = async function (todoId) {
    try {
        const user = firebase.auth().currentUser;
        if (!user) return;

        const db = firebase.firestore();
        await db.collection("users").doc(user.uid).collection("todos").doc(todoId).delete();
    } catch (error) {
        console.error("Error deleting todo:", error);
    }
};
