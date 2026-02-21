// Configuration
const REQUIRED_VISIBILITY = 0.5;

// URL Params & Activity setup
const urlParams = new URLSearchParams(window.location.search);
const activityType = urlParams.get('activity') || 'pushups';

// Activity Metadata
const ACTIVITY_CONFIG = {
    'pushups': { name: "Push-Up Counter", type: "POSE" },
    'squats': { name: "Squats Tracking", type: "POSE" },
    'bicepcurls': { name: "Bicep Curls", type: "POSE" },
    'lunges': { name: "Lunges Tracking", type: "POSE" },
    'palm': { name: "Palm Tracking", type: "HANDS" },
    'headnod': { name: "Head Nod Counter", type: "FACE_MESH" }
};
const config = ACTIVITY_CONFIG[activityType] || ACTIVITY_CONFIG['pushups'];

// Update UI Title
document.getElementById('activity-title').innerText = config.name;

// --- State Variables ---
let repCount = 0;
let phase = "WAIT"; // Depends on activity
let isTesting = false;
let camera = null;
let currentBadge = "Beginner";
let activeModel = null;

// Break Timer State
let breakTimerInterval = null;
let secondsRemaining = 0;
let totalTimerSeconds = 0;

// Extracted Tracker specific states
// (No baselines needed anymore as we use scale-invariant geometry)

// DOM Elements
const videoElement = document.getElementsByClassName('input_video')[0];
const canvasElement = document.getElementsByClassName('output_canvas')[0];
const canvasCtx = canvasElement.getContext('2d');
const repCountEl = document.getElementById('rep-count');
const phaseEl = document.getElementById('current-phase');
const badgeEl = document.getElementById('current-badge');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const resetBtn = document.getElementById('reset-btn');
const warningMsg = document.getElementById('warning-message');
const leaderboardList = document.getElementById('leaderboard-list');

// Timer DOM Elements
const breakIntervalSelect = document.getElementById('break-interval');
const timerDisplay = document.getElementById('timer-display');
const timerCircle = document.getElementById('timer-circle');

// --- Helper Functions ---
function calculateAngle(a, b, c) {
    const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let angle = Math.abs(radians * 180.0 / Math.PI);
    if (angle > 180.0) angle = 360 - angle;
    return angle;
}

function updateStats() {
    repCountEl.innerText = repCount;
    if (repCount < 10) currentBadge = "Beginner";
    else if (repCount < 25) currentBadge = "Intermediate";
    else currentBadge = "Advanced";
    badgeEl.innerText = currentBadge;
}

function showWarning(msg) {
    if (msg) {
        warningMsg.innerText = msg;
        warningMsg.classList.remove('hidden');
    } else {
        warningMsg.classList.add('hidden');
    }
}

// Draw initial state
canvasCtx.fillStyle = '#1e212c';
canvasCtx.fillRect(0, 0, canvasElement.width, canvasElement.height);
canvasCtx.fillStyle = '#ff9800';
canvasCtx.font = "20px Inter";
canvasCtx.textAlign = "center";
canvasCtx.fillText("Loading AI Model and Camera... please wait.", canvasElement.width / 2, canvasElement.height / 2);

// --- 1. Push-up Logic ---
function handlePushups(landmarks, isBodyVisible) {
    const shoulder = landmarks[11];
    const elbow = landmarks[13];
    const wrist = landmarks[15];

    // Angle display UI elements
    const angleBox = document.getElementById('angle-box');
    const angleLabel = document.getElementById('angle-label');
    const angleValue = document.getElementById('current-angle');

    if (angleBox) {
        angleBox.style.display = 'flex';
        angleLabel.innerText = 'Elbow Angle';
    }

    if (shoulder.visibility > REQUIRED_VISIBILITY && elbow.visibility > REQUIRED_VISIBILITY && wrist.visibility > REQUIRED_VISIBILITY) {
        const angle = calculateAngle(shoulder, elbow, wrist);

        if (angleValue) {
            angleValue.innerText = Math.round(angle) + "°";
        }

        // Only process rep counting if full body is visible
        if (isBodyVisible) {
            if (angle > 160) {
                if (phase === "DOWN") {
                    repCount++;
                    updateStats();
                }
                phase = "UP";
            } else if (angle < 70) {
                phase = "DOWN";
            }
        }
        phaseEl.innerText = phase;

        canvasCtx.fillStyle = '#ff1744';
        canvasCtx.fillText(Math.round(angle) + "°", elbow.x * canvasElement.width + 15, elbow.y * canvasElement.height);
    }
}

// --- 2. Squats Logic ---
function handleSquats(landmarks, isBodyVisible) {
    const hip = landmarks[23];
    const knee = landmarks[25];
    const ankle = landmarks[27];

    // Angle display UI elements
    const angleBox = document.getElementById('angle-box');
    const angleLabel = document.getElementById('angle-label');
    const angleValue = document.getElementById('current-angle');

    if (angleBox) {
        angleBox.style.display = 'flex';
        angleLabel.innerText = 'Knee Angle';
    }

    if (hip.visibility > REQUIRED_VISIBILITY && knee.visibility > REQUIRED_VISIBILITY && ankle.visibility > REQUIRED_VISIBILITY) {
        const angle = calculateAngle(hip, knee, ankle);

        if (angleValue) {
            angleValue.innerText = Math.round(angle) + "°";
        }

        // Only process rep counting if full body is visible
        if (isBodyVisible) {
            if (angle > 160) {
                if (phase === "DOWN") {
                    repCount++;
                    updateStats();
                }
                phase = "UP";
            } else if (angle < 90) {
                phase = "DOWN";
            }
        }
        phaseEl.innerText = phase;

        canvasCtx.fillStyle = '#ff1744';
        canvasCtx.fillText(Math.round(angle) + "°", knee.x * canvasElement.width + 15, knee.y * canvasElement.height);
    }
}

// --- 3. Bicep Curls Logic ---
function handleBicepCurls(landmarks, isBodyVisible) {
    const shoulder = landmarks[11];
    const elbow = landmarks[13];
    const wrist = landmarks[15];

    const angleBox = document.getElementById('angle-box');
    const angleLabel = document.getElementById('angle-label');
    const angleValue = document.getElementById('current-angle');

    if (angleBox) {
        angleBox.style.display = 'flex';
        angleLabel.innerText = 'Curl Angle';
    }

    if (shoulder.visibility > REQUIRED_VISIBILITY && elbow.visibility > REQUIRED_VISIBILITY && wrist.visibility > REQUIRED_VISIBILITY) {
        const angle = calculateAngle(shoulder, elbow, wrist);

        if (angleValue) {
            angleValue.innerText = Math.round(angle) + "°";
        }

        if (isBodyVisible) {
            if (angle > 140) {
                if (phase === "UP") {
                    repCount++;
                    updateStats();
                }
                phase = "DOWN";
            } else if (angle < 60) {
                phase = "UP";
            }
        }
        phaseEl.innerText = phase;

        canvasCtx.fillStyle = '#ff1744';
        canvasCtx.fillText(Math.round(angle) + "°", elbow.x * canvasElement.width + 15, elbow.y * canvasElement.height);
    }
}

// --- 4. Lunges Logic ---
function handleLunges(landmarks, isBodyVisible) {
    const hip = landmarks[23];
    const knee = landmarks[25];
    const ankle = landmarks[27];

    const angleBox = document.getElementById('angle-box');
    const angleLabel = document.getElementById('angle-label');
    const angleValue = document.getElementById('current-angle');

    if (angleBox) {
        angleBox.style.display = 'flex';
        angleLabel.innerText = 'Lunge Angle';
    }

    if (hip.visibility > REQUIRED_VISIBILITY && knee.visibility > REQUIRED_VISIBILITY && ankle.visibility > REQUIRED_VISIBILITY) {
        const angle = calculateAngle(hip, knee, ankle);

        if (angleValue) {
            angleValue.innerText = Math.round(angle) + "°";
        }

        if (isBodyVisible) {
            if (angle > 160) {
                if (phase === "DOWN") {
                    repCount++;
                    updateStats();
                }
                phase = "UP";
            } else if (angle < 100) {
                phase = "DOWN";
            }
        }
        phaseEl.innerText = phase;

        canvasCtx.fillStyle = '#ff1744';
        canvasCtx.fillText(Math.round(angle) + "°", knee.x * canvasElement.width + 15, knee.y * canvasElement.height);
    }
}

// --- 5. Palm Logic ---
function handlePalm(landmarks) {
    const wrist = landmarks[0];
    const indexTip = landmarks[8];
    const indexMcp = landmarks[5];

    // Simple scale-invariant logic: 
    // Is the distance from index tip to wrist much larger than knuckle to wrist?
    const distTip = Math.hypot(indexTip.x - wrist.x, indexTip.y - wrist.y);
    const distMcp = Math.hypot(indexMcp.x - wrist.x, indexMcp.y - wrist.y);

    // If tip is 1.5x further than the knuckle, hand is open.
    // If it's closer (like 1.2x), it's curled/closed.
    if (distTip > distMcp * 1.5) {
        if (phase === "CLOSED" || phase === "WAIT") {
            phase = "OPEN";
        }
    } else if (distTip < distMcp * 1.2) {
        if (phase === "OPEN") {
            repCount++;
            updateStats();
            phase = "CLOSED";
        } else if (phase === "WAIT") {
            phase = "CLOSED";
        }
    }
    phaseEl.innerText = phase;
}

// --- 4. Head Nod Logic ---
function handleHeadNod(landmarks) {
    const nose = landmarks[1]; // FaceMesh nose tip
    const forehead = landmarks[10]; // Top of face
    const chin = landmarks[152]; // Bottom of chin

    // When a person nods down, the 2D projection of the top half of their face
    // appears to stretch, while the bottom half (nose to chin) compresses.
    const distTop = Math.hypot(forehead.x - nose.x, forehead.y - nose.y);
    const distBottom = Math.hypot(chin.x - nose.x, chin.y - nose.y);

    // Scale-invariant pitch ratio
    const pitchRatio = distTop / distBottom;

    // Provide visual feedback for debugging
    canvasCtx.fillStyle = '#ff1744';
    canvasCtx.fillText(`Pitch Ratio: ${pitchRatio.toFixed(2)}`, nose.x * canvasElement.width, nose.y * canvasElement.height - 20);

    // Normal ratio looking straight is roughly 1.0 -> 1.2
    // Nodding down drastically increases the ratio > 1.3
    if (pitchRatio > 1.35) {
        if (phase === "WAIT" || phase === "UP") {
            phase = "DOWN";
        }
    } else if (pitchRatio < 1.15) {
        if (phase === "DOWN") {
            repCount++;
            updateStats();
            phase = "UP";
        } else if (phase === "WAIT") {
            phase = "UP";
        }
    }

    phaseEl.innerText = phase;
}


// --- Main AI Processing Router ---

// Base Draw Frame
function resetCanvas(image) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.drawImage(image, 0, 0, canvasElement.width, canvasElement.height);
}

// Pose processor
let hasFirstPose = false;
function onPoseResults(results) {
    if (!hasFirstPose) {
        console.log("🎯 First Pose Detection Received! ✅", results);
        hasFirstPose = true;
    }
    resetCanvas(results.image);
    if (results.poseLandmarks) {
        let isBodyVisible = true;
        let stickColor = '#00e676'; // Default GREEN

        if (activityType === 'pushups' || activityType === 'squats' || activityType === 'bicepcurls' || activityType === 'lunges') {
            const leftShoulder = results.poseLandmarks[11]?.visibility || 0;
            const rightShoulder = results.poseLandmarks[12]?.visibility || 0;
            const leftHip = results.poseLandmarks[23]?.visibility || 0;
            const rightHip = results.poseLandmarks[24]?.visibility || 0;
            const leftKnee = results.poseLandmarks[25]?.visibility || 0;
            const rightKnee = results.poseLandmarks[26]?.visibility || 0;
            const leftAnkle = results.poseLandmarks[27]?.visibility || 0;
            const rightAnkle = results.poseLandmarks[28]?.visibility || 0;

            // At least one side of the body must have these joints sufficiently visible
            const shoulderVis = Math.max(leftShoulder, rightShoulder);
            const hipVis = Math.max(leftHip, rightHip);
            const kneeVis = Math.max(leftKnee, rightKnee);
            const ankleVis = Math.max(leftAnkle, rightAnkle);

            if (shoulderVis < 0.5 || hipVis < 0.5 || kneeVis < 0.5 || ankleVis < 0.5) {
                isBodyVisible = false;
                stickColor = '#ff1744'; // RED indicating tracking is paused
                showWarning("⚠️ Full body not visible! Please adjust camera.");
            } else {
                showWarning("");
            }
        }

        drawConnectors(canvasCtx, results.poseLandmarks, POSE_CONNECTIONS, { color: stickColor, lineWidth: 4 });
        drawLandmarks(canvasCtx, results.poseLandmarks, { color: '#2979ff', lineWidth: 2, radius: 4 });

        if (isTesting) {
            if (activityType === 'pushups') handlePushups(results.poseLandmarks, isBodyVisible);
            else if (activityType === 'squats') handleSquats(results.poseLandmarks, isBodyVisible);
            else if (activityType === 'bicepcurls') handleBicepCurls(results.poseLandmarks, isBodyVisible);
            else if (activityType === 'lunges') handleLunges(results.poseLandmarks, isBodyVisible);
        }
    } else {
        if (isTesting) console.log("Pose Model: No landmarks detected");
    }
    canvasCtx.restore();
}

// Hands processor
let hasFirstHands = false;
function onHandsResults(results) {
    if (!hasFirstHands) {
        console.log("🎯 First Hands Detection Received! ✅", results);
        hasFirstHands = true;
    }
    resetCanvas(results.image);
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#00e676', lineWidth: 4 });
        drawLandmarks(canvasCtx, landmarks, { color: '#2979ff', lineWidth: 2, radius: 4 });

        if (isTesting) handlePalm(landmarks);
    } else {
        if (isTesting) console.log("Hands Model: No hand detected");
    }
    canvasCtx.restore();
}

// Face processor
let hasFirstFace = false;
function onFaceResults(results) {
    if (!hasFirstFace) {
        console.log("🎯 First FaceMesh Detection Received! ✅", results);
        hasFirstFace = true;
    }
    resetCanvas(results.image);
    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        const landmarks = results.multiFaceLandmarks[0];
        drawConnectors(canvasCtx, landmarks, FACEMESH_TESSELATION, { color: '#C0C0C070', lineWidth: 1 });

        if (isTesting) handleHeadNod(landmarks);
    } else {
        if (isTesting) console.log("FaceMesh Model: No face detected");
    }
    canvasCtx.restore();
}

// --- Initialize Model Dynamically ---
console.log(`[INIT] Assigning Active Model: ${config.type}...`);

try {
    if (config.type === "POSE") {
        activeModel = new Pose({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}` });
        activeModel.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        activeModel.onResults(onPoseResults);
    } else if (config.type === "HANDS") {
        activeModel = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
        activeModel.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        activeModel.onResults(onHandsResults);
    } else if (config.type === "FACE_MESH") {
        activeModel = new FaceMesh({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}` });
        activeModel.setOptions({ maxNumFaces: 1, refineLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        activeModel.onResults(onFaceResults);
    }

    if (activeModel) {
        // Explicitly initialize to catch loading errors
        activeModel.initialize().then(() => {
            console.log(`[INIT SUCCESS] ✅ ${config.type} model firmly loaded into memory.`);
        }).catch(err => {
            console.error(`[INIT ERROR] ❌ ${config.type} failed to load the WebAssembly backend:`, err);
        });
    }

} catch (err) {
    console.error("[INIT ERROR] ❌ Critical crash instantiating model class.", err);
}

// --- Camera Startup Logic ---
// We open webcam automatically
console.log(`[CAMERA] Checking media devices...`);
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showWarning("Camera access denied! Secure HTTPS server required.");
    console.error("[CAMERA ERROR] ❌ navigator.mediaDevices is utterly undefined. Are you running on HTTPS or strictly Localhost?");
} else {
    // Start Camera Automatically mapping to activeModel
    console.log(`[CAMERA] Requesting video feed...`);
    camera = new Camera(videoElement, {
        onFrame: async () => {
            if (activeModel) {
                await activeModel.send({ image: videoElement }).catch(err => {
                    console.error("[PREDICT ERROR] ❌ Active Model .send() threw an exception: ", err);
                });
            }
        },
        width: 640,
        height: 480
    });
    camera.start().then(() => {
        showWarning(""); // Clear "Wait" message if any
        startBtn.classList.remove('hidden'); // allow start test
        console.log("[CAMERA SUCCESS] ✅ Feed connected to <video> block and feeding into .send()");
    }).catch(e => {
        showWarning("Failed to access camera. Please allow permissions.");
        console.error("[CAMERA ERROR] ❌ .start() promise rejected. Camera busy or blocked?", e);
    });
}

// --- App Flow Interactions ---

function updateTimerDisplay() {
    const mins = Math.floor(secondsRemaining / 60);
    const secs = secondsRemaining % 60;
    if (timerDisplay) {
        timerDisplay.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    if (timerCircle && totalTimerSeconds > 0) {
        // 283 is the circumference of the circle (r=45). 
        // 0 offset means the circle is completely drawn (at the start).
        // 283 offset means the circle is completely erased (at the end).
        const progress = 1 - (secondsRemaining / totalTimerSeconds);
        const offset = progress * 283;
        timerCircle.style.strokeDashoffset = offset;
    }
}

function startBreakTimer() {
    clearInterval(breakTimerInterval);
    if (!breakIntervalSelect) return;

    const intervalMinutes = parseInt(breakIntervalSelect.value, 10);
    if (intervalMinutes > 0) {
        totalTimerSeconds = intervalMinutes * 60;
        secondsRemaining = totalTimerSeconds;
        updateTimerDisplay();
        breakTimerInterval = setInterval(() => {
            secondsRemaining--;
            updateTimerDisplay();

            if (secondsRemaining <= 0) {
                clearInterval(breakTimerInterval);
                showWarning("⏳ Time for a Break! You've been working hard.");

                // Stop testing cleanly
                isTesting = false;
                startBtn.classList.remove('hidden');
                stopBtn.classList.add('hidden');

                setTimeout(() => {
                    alert("Time for a break! Take a few minutes to rest before continuing.");
                }, 500);
            }
        }, 1000);
    } else {
        totalTimerSeconds = 0;
        if (timerDisplay) timerDisplay.innerText = "00:00";
        if (timerCircle) timerCircle.style.strokeDashoffset = 0;
    }
}

function stopBreakTimer() {
    clearInterval(breakTimerInterval);
    if (timerDisplay) timerDisplay.innerText = "00:00";
    if (timerCircle) timerCircle.style.strokeDashoffset = 0;
}

startBtn.addEventListener('click', () => {
    isTesting = true;
    repCount = 0;
    phase = "WAIT";

    updateStats();
    phaseEl.innerText = phase;
    startBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');

    startBreakTimer();
});

resetBtn.addEventListener('click', () => {
    repCount = 0;
    phase = "WAIT";
    updateStats();
    phaseEl.innerText = phase;

    if (isTesting) {
        startBreakTimer(); // Restart the clock if we are actively testing
    } else {
        stopBreakTimer();
    }
});

stopBtn.addEventListener('click', async () => {
    isTesting = false;
    startBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');

    stopBreakTimer();

    // Save to Firebase
    await saveScore();
});

// --- Firebase & Leaderboard Logic ---
if (window.firebase && firebase.auth) {
    firebase.auth().onAuthStateChanged((user) => {
        if (user) {
            fetchLeaderboard();
        }
    });
}

function fetchLeaderboard() {
    firebase.firestore().collection(`leaderboard_${activityType}`)
        .orderBy("score", "desc")
        .limit(10)
        .onSnapshot((snapshot) => {
            leaderboardList.innerHTML = "";
            let rank = 1;
            snapshot.forEach((doc) => {
                const data = doc.data();
                const li = document.createElement("li");

                li.innerHTML = `
                    <div style="display: flex; align-items: center;">
                        <span class="rank">#${rank}</span>
                        <span class="lb-email">${data.email.split('@')[0]}</span>
                    </div>
                    <div style="display: flex; align-items: center;">
                        <span class="lb-score">${data.score}</span>
                        <span class="lb-badge">${data.badge}</span>
                    </div>
                `;
                leaderboardList.appendChild(li);
                rank++;
            });
        }, (error) => {
            console.error("Leaderboard error:", error);
        });
}

async function saveScore() {
    let user = null;
    if (window.firebase && firebase.auth) {
        user = firebase.auth().currentUser;
    }

    if (!user) {
        alert("You must be logged in to save scores.");
        return;
    }

    if (repCount === 0) return;

    try {
        const timestamp = firebase.firestore.FieldValue.serverTimestamp();

        // 1. Add to global leaderboard
        await firebase.firestore().collection(`leaderboard_${activityType}`).add({
            email: user.email,
            activity: activityType,
            score: repCount,
            badge: currentBadge,
            timestamp: timestamp
        });

        // 2. Add to User's persistent activity subcollection
        await firebase.firestore().collection("users").doc(user.uid).collection("activities").add({
            activityType: activityType,
            count: repCount, // Raw repetition count
            score: repCount, // Redundant for now, but scalable if scores decouple from counts
            badge: currentBadge,
            timestamp: timestamp
        });

        alert(`Score saved: ${repCount} reps!`);
        fetchLeaderboard(); // Update live list
    } catch (e) {
        console.error("Error adding document: ", e);
    }
}
