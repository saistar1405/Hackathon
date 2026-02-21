document.addEventListener("DOMContentLoaded", () => {
    // Wait for Auth State to resolve before fetching
    if (window.firebase && firebase.auth) {
        firebase.auth().onAuthStateChanged((user) => {
            if (user) {
                fetchUserProfile(user);
                fetchUserVideos(user);
            } else {
                window.location.href = "index.html"; // Protect route
            }
        });
    }

    // Video Upload Bindings
    const videoInput = document.getElementById("video-input");
    const fileNameDisplay = document.getElementById("file-name-display");
    const uploadVideoBtn = document.getElementById("upload-video-btn");

    if (videoInput) {
        videoInput.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) {
                fileNameDisplay.innerText = file.name;
                uploadVideoBtn.style.display = "block"; // Show upload button
            } else {
                fileNameDisplay.innerText = "No file chosen";
                uploadVideoBtn.style.display = "none";
            }
        });
    }

    if (uploadVideoBtn) {
        uploadVideoBtn.addEventListener("click", handleVideoUpload);
    }

    // Bind Feedback Event
    const feedbackBtn = document.getElementById("submit-feedback-btn");
    if (feedbackBtn) {
        feedbackBtn.addEventListener("click", submitFeedback);
    }
});

async function fetchUserProfile(user) {
    const db = firebase.firestore();
    const greetingEl = document.getElementById("profile-greeting");
    const joinedEl = document.getElementById("profile-joined");
    const navUserEl = document.getElementById("nav-username");

    try {
        const userDoc = await db.collection("users").doc(user.uid).get();
        let username = "Athlete";
        let joinedDate = "Unknown";

        if (userDoc.exists) {
            const data = userDoc.data();
            username = data.username || "Athlete";
            if (data.createdAt) {
                joinedDate = data.createdAt.toDate().toLocaleDateString();
            }
        }

        greetingEl.innerText = `Athlete Profile: ${username}`;
        joinedEl.innerText = `Member since: ${joinedDate}`;

        if (navUserEl) {
            navUserEl.innerText = `@${username}`;
        }

    } catch (error) {
        console.error("Error fetching user profile:", error);
        greetingEl.innerText = "Error loading profile.";
    }
}

async function fetchUserVideos(user) {
    const db = firebase.firestore();
    const videoGallery = document.getElementById("video-gallery");
    const noVideosMsg = document.getElementById("no-videos-msg");

    try {
        const videosSnapshot = await db.collection("users").doc(user.uid).collection("videos")
            .orderBy("uploadedAt", "desc")
            .get();

        if (!videosSnapshot.empty) {
            if (noVideosMsg) noVideosMsg.style.display = "none";

            // Clear existing to prevent duplicates during re-fetch
            videoGallery.innerHTML = "";

            videosSnapshot.forEach(doc => {
                const data = doc.data();
                renderVideoCard(data, videoGallery);
            });
        } else {
            if (noVideosMsg) noVideosMsg.style.display = "block";
            // Make sure gallery is empty except for no-video msg
            videoGallery.innerHTML = "";
            videoGallery.appendChild(noVideosMsg);
        }

    } catch (error) {
        console.error("Error fetching videos:", error);
        if (noVideosMsg) {
            noVideosMsg.innerText = "Failed to load videos.";
            noVideosMsg.style.color = "var(--error)";
            noVideosMsg.style.display = "block";
        }
    }
}

function renderVideoCard(videoData, container) {
    const card = document.createElement('div');
    card.style.background = 'rgba(255,255,255,0.05)';
    card.style.borderRadius = '8px';
    card.style.padding = '1rem';
    card.style.border = '1px solid rgba(255,255,255,0.1)';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';

    const dateStr = videoData.uploadedAt ? videoData.uploadedAt.toDate().toLocaleDateString() : 'Recent';

    card.innerHTML = `
        <video controls style="width: 100%; border-radius: 4px; background: #000; margin-bottom: 0.5rem; max-height: 200px;">
            <source src="${videoData.downloadURL}" type="video/mp4">
            Your browser does not support the video tag.
        </video>
        <p style="color: var(--primary); font-size: 0.9rem; margin-bottom: 0.2rem; font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${videoData.fileName}">${videoData.fileName}</p>
        <p style="color: var(--text-muted); font-size: 0.8rem; margin: 0;">Uploaded: ${dateStr}</p>
    `;

    container.appendChild(card);
}

function handleVideoUpload() {
    const user = firebase.auth().currentUser;
    if (!user) {
        alert("You must be logged in to upload videos.");
        return;
    }

    const videoInput = document.getElementById("video-input");
    const file = videoInput.files[0];

    if (!file) {
        alert("Please select a video file first.");
        return;
    }

    // Only allow video formats
    if (!file.type.startsWith('video/')) {
        alert("Selected file is not a valid video format. Please upload an MP4, MOV, or similar video file.");
        return;
    }

    const uploadBtn = document.getElementById("upload-video-btn");
    const progressContainer = document.getElementById("upload-progress-container");
    const progressBar = document.getElementById("upload-progress");
    const statusText = document.getElementById("upload-status");
    const noVideosMsg = document.getElementById("no-videos-msg");

    // UI Updates
    uploadBtn.disabled = true;
    uploadBtn.innerText = "Uploading...";
    progressContainer.style.display = "block";
    progressBar.value = 0;
    statusText.innerText = "0%";
    statusText.style.color = "var(--primary)";

    const timestamp = Date.now();
    // Sanitize filename to prevent ugly paths
    const safeFileName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const storagePath = `users/${user.uid}/videos/${timestamp}_${safeFileName}`;

    const storageRef = firebase.storage().ref(storagePath);
    const uploadTask = storageRef.put(file);

    uploadTask.on('state_changed',
        (snapshot) => {
            // Track progress
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            progressBar.value = progress;
            statusText.innerText = `${Math.round(progress)}% executed`;
        },
        (error) => {
            // Handle errors
            console.error("Upload failed:", error);
            statusText.innerText = "Upload failed. Please try again.";
            statusText.style.color = "var(--error)";
            uploadBtn.disabled = false;
            uploadBtn.innerText = "Upload Video";
        },
        async () => {
            // Upload completed successfully
            statusText.innerText = "Processing link...";

            try {
                const downloadURL = await uploadTask.snapshot.ref.getDownloadURL();

                // Save metadata in Firestore
                const db = firebase.firestore();
                await db.collection("users").doc(user.uid).collection("videos").add({
                    fileName: file.name,
                    storagePath: storagePath,
                    downloadURL: downloadURL,
                    uploadedAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                statusText.innerText = "Upload Complete!";
                statusText.style.color = "#00e676";

                // Reset inputs cleanly
                setTimeout(() => {
                    videoInput.value = "";
                    document.getElementById("file-name-display").innerText = "No file chosen";
                    uploadBtn.style.display = "none";
                    uploadBtn.disabled = false;
                    uploadBtn.innerText = "Upload Video";
                    progressContainer.style.display = "none";

                    // Directly refresh the gallery
                    fetchUserVideos(user);
                }, 2000);

            } catch (err) {
                console.error("Failed to get download URL & save doc:", err);
                statusText.innerText = "Video uploaded but failed to sync to profile.";
                statusText.style.color = "var(--error)";
                uploadBtn.disabled = false;
                uploadBtn.innerText = "Upload Video";
            }
        }
    );
}

// Reuse the feedback logic from dashboard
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
