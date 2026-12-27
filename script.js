const file = document.getElementById("file"); // file uploader
const audio = document.getElementById("audio"); // you play audio through this
const audioUI = document.getElementById("audio-ui");
const canvas = document.getElementById("canvas"); // the tag we draw our visualizer to
const ctx = canvas.getContext("2d"); // allows us to draw to the canvas

let audioCtx; // lets us interact with the browser's audio
let analyzer; // the audio analyzer!
let data; // frequency data

const preset = document.getElementById("preset-button");

let tipHeights = [];
let tipSolidHeights = [];

//GAME VAR
let birdImage = new Image();
let topObstacleImage = new Image();
let bottomObstacleImage = new Image();

let score = 0;
let gameOver = false;
let deliveryComplete = false;
let obstacleCooldown = 0;

const bird = {
    x: 120,
    y: canvas.height / 2,
    width: 30,
    height: 30,
    velocity: 0,
    gravity: 0.25,
    jump: -5.5
};

const obstacles = {
    list: [],
    width: 77,
    minTop: 40, // high fq (height of top pipe equilvalent)
    maxTop: 550, // low fq
    minGap: 100, // min gap inbtw so its playable
    speed: 4,
    spacing: 320, // btw obstacles
    displacement: 0, // px since last obstacle
    volumeTheshold: 10 // min avg volume to spawn
};

//MSG VAR 
const firebaseConfig = {
    apiKey: "AIzaSyAFcPrCojG41OzIM4smW81cZmk4DDk5tEY",
    authDomain: "advent-final.firebaseapp.com",
    databaseURL: "https://advent-final-default-rtdb.firebaseio.com",
    projectId: "advent-final",
    storageBucket: "advent-final.firebasestorage.app",
    messagingSenderId: "276224514641",
    appId: "1:276224514641:web:3345e346ba10bb258b7670"
};

firebase.initializeApp(firebaseConfig);
const notebook = firebase.database().ref("fish");

const tree = document.getElementById("tree");
const count = document.getElementById("count");
const hint = document.getElementById("hint");
const hangButton = document.getElementById("hangButton");
const cancelButton = document.getElementById("cancelButton");
 
const writeBox = document.getElementById("writeBox");
const form = document.getElementById("form");
const nameInput = document.getElementById("nameInput");
const messageInput = document.getElementById("messageInput");
const formCancel = document.getElementById("formCancel");
 
const readBox = document.getElementById("readBox");
const readfish = document.getElementById("readfish");
const readMessage = document.getElementById("readMessage");
const readName = document.getElementById("readName");
const closeButton = document.getElementById("closeButton");

const deliveryBox = document.getElementById("delivery-box");
const placeFish = document.getElementById("place-fish-button");

const gameOverBox = document.getElementById("game-over");
const tryAgain = document.getElementById("try-again");

const deliveryInstructionsBox = document.getElementById("delivery-instructions");
const deliveryUnderstood = document.getElementById("delivery-instructions-understood");

const endBox = document.getElementById("end-box");
const endCancelBox = document.getElementById("end-box-cancel");
const endUnderstood = document.getElementById("end-understood");
const endCancelUnderstood = document.getElementById("end-understood-cancel");

const introUI = document.getElementsByClassName("intro");

const endText = document.getElementById("end-thanks");

const cancelDelivery1 = document.getElementById("cancel-delivery-1"); // horrible naming/way of doing this i know
const cancelDelivery2 = document.getElementById("cancel-delivery-2");

const introTree = document.getElementById("distant-tree-image");
const returnHome = document.getElementById("return");

const playAudio = document.getElementById("play-audio");

const snowStage = document.getElementById("snow-stage");

let tapX = 0;
let tapY = 0;
let fishCount = 0;
let placing = false;
let pendingFish = null;

const hitStorage = {};

//HELPER/MISC FUNCTIONS
function siteHandler() {
    loadImages()

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    window.addEventListener("keydown", handleInput);
    window.addEventListener("pointerdown", handleInput);
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function integerGenerator(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isOpaque(image, point, box = image.getBoundingClientRect()) {
    if ((!image.complete) || (image.naturalWidth === 0)) return false;

    const pointX = point.clientX ?? point.x;
    const pointY = point.clientY ?? point.y;

    const mouseX = Math.floor((pointX - box.left) * (image.naturalWidth / box.width));
    const mouseY = Math.floor((pointY - box.top) * (image.naturalHeight / box.height));

    if ((mouseX < 0) || (mouseY < 0) || (mouseX >= image.naturalWidth) || (mouseY >= image.naturalHeight)) return false;   

    if (!hitStorage[image.src]) {
        const hitCanvas = document.createElement("canvas");
        hitCanvas.width = image.naturalWidth;
        hitCanvas.height = image.naturalHeight;
        const hitCanvasCtx = hitCanvas.getContext("2d", { willReadFrequently: true });
        hitCanvasCtx.drawImage(image, 0, 0);
        hitStorage[image.src] = hitCanvasCtx;
    }

    return hitStorage[image.src].getImageData(mouseX, mouseY, 1, 1).data[3] > 0;
}

//AUDIO FUNCTIONS
file.onchange = () => { // makes the function run whenever you upload a file
    if (!file.files.length) return; // only run if a file was selected

    audio.src = URL.createObjectURL(file.files[0]); // turn your audio into usable data for your script
    
    audio.play();
};

audio.onplay = () => { // upon playing the song
    audioUI.hidden = true;

    if (!audioCtx) { // make sure everything is only initialized once
        audioCtx = new AudioContext(); // if the browser-audio connection doesn't exist, create it!

        const source = audioCtx.createMediaElementSource(audio); // audio source
        analyzer = audioCtx.createAnalyser();

        source.connect(analyzer); // connect analyzer to the audio 
        analyzer.connect(audioCtx.destination); // send to your speakers

        analyzer.fftSize = 128; // scary fast fourier transform, the math that lets this happen

        data = new Uint8Array(analyzer.frequencyBinCount); // array of frequencies!

        draw();
    }

    audioCtx.resume();
};

function draw() { // define a function called 'draw'
    analyzer.getByteFrequencyData(data);

    const canvasWidth = window.innerWidth;
    const canvasHeight = window.innerHeight;

    for (let i = 0; i < data.length; i++) {
        tipHeights.push(integerGenerator(25, 55));
    }

    for (let i = 0; i < data.length; i++) {
        tipSolidHeights.push(integerGenerator(20, 50));
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight); // clear any other rectangles

    const barWidth = canvasWidth / data.length; // define a bar width

    for (let i = 0; i < data.length; i++) { // loop through all frequencies in our data
        const height = data[i];
        const tipHeight = Math.min(height, tipHeights[i]);
        const tipSolidHeight = Math.min(height, tipSolidHeights[i]);

        ctx.fillStyle = "#627de0";
        ctx.fillRect(
            i * barWidth,
            canvasHeight - height,
            barWidth - 5,
            height
        ); // create one bar!
        ctx.fillRect(
            i * barWidth,
            0,
            barWidth - 5,
            height
        );

        if (height > 0) {
            ctx.fillStyle = "#6e9ee7";
            ctx.beginPath();
            ctx.moveTo(i * barWidth, canvasHeight - height);
            ctx.lineTo((i * barWidth) + ((barWidth - 5) / 2), canvasHeight - height - tipHeight);
            ctx.lineTo((i * barWidth) + (barWidth - 5), canvasHeight - height);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(i * barWidth, height);
            ctx.lineTo((i * barWidth) + ((barWidth - 5) / 2), height + tipHeight);
            ctx.lineTo((i * barWidth) + (barWidth - 5), height);
            ctx.fill();
           
            ctx.fillRect(
                i * barWidth,
                canvasHeight - height,
                barWidth - 5,
                tipSolidHeight
            ); // create one bar!
            ctx.fillRect(
                i * barWidth,
                height - tipSolidHeight,
                barWidth - 5,
                tipSolidHeight
            ); // create one bar!
        }
    }

    updateBird();
    drawBird();
    updateObstacles();
    drawObstacles();

    requestAnimationFrame(draw);
}

preset.onclick = () => {
    audio.src = "see_you_tomorrow.wav";
    // audio.loop = true;

    // uploadLabel.textContent = "Change Song";

    // songNameDisplay.textContent = "See you tomorrow";
    
    audio.play()
}

playAudio.onclick = () => {
    if (!file.files.length) return; 
    audio.play();
}

//GAME FUNCTIONS
function loadImages() {
    birdImage.src = "fish1.png";
    birdImage.onload = () => {
        bird.width = (30 * birdImage.naturalWidth) / birdImage.naturalHeight;
    };

    topObstacleImage.src = "obstacle_top.png";

    bottomObstacleImage.src = "obstacle_bottom.png";
}

function drawBird() {
    if (deliveryComplete) return;
    
    ctx.drawImage(
      birdImage,
      bird.x,
      bird.y,
      bird.width,
      bird.height
    );
}

function updateBird() {
    if ((audio.paused && !audio.ended) || gameOver || deliveryComplete) return;

    bird.velocity += bird.gravity;
    bird.y += bird.velocity;

    if (bird.y + bird.height >= canvas.height || bird.y < 0) {
        endGame();
    }
}

function flap() {
    if ((audio.ended || !audio.paused) && !gameOver && !deliveryComplete) {
        bird.velocity = bird.jump;
    }
}

function drawObstacles() {
    for (let i = 0; i < obstacles.list.length; i++) {
        let obstacle = obstacles.list[i];
        let bottomY = obstacle.top + obstacle.gap;

        
        ctx.drawImage(
            topObstacleImage, 
            obstacle.x, 
            obstacle.top - canvas.height,
            obstacles.width,
            canvas.height
        );

        ctx.drawImage(
            bottomObstacleImage, 
            obstacle.x, 
            bottomY,
            obstacles.width,
            canvas.height
        );
    }
}

function updateObstacles() {
    if ((audio.paused && !audio.ended) || gameOver || deliveryComplete) return;
    
    obstacles.displacement += obstacles.speed;

    if (!audio.ended && analyzer && data && (obstacles.displacement >= obstacles.spacing)) {
        obstacles.displacement = 0;



        let totalVolume = 0;
        let weightedFrequencySum = 0;

        for (let i = 0; i < data.length; i++) {
            totalVolume += data[i];
            weightedFrequencySum += i * data[i];
        }

        let averageVolume = totalVolume / data.length;

        if (averageVolume >= obstacles.volumeTheshold) {
            let averageFrequencyBin = totalVolume > 0 ? weightedFrequencySum / totalVolume : 0;
            let percentFrequency = Math.min(1, averageFrequencyBin / (data.length * 0.5));
            let percentVolume = Math.min(1, averageVolume / 180);

            let topHeight = obstacles.maxTop - percentFrequency * (obstacles.maxTop - obstacles.minTop);

            let maxGap = Math.min(400, canvas.height - topHeight);
            let gap = obstacles.minGap + percentVolume * Math.max(0, maxGap - obstacles.minGap);

            obstacles.list.push({ 
                x: canvas.width, 
                top: topHeight, 
                gap: gap,
                topBox: { left: canvas.width, top: topHeight - canvas.height, width: obstacles.width, height: canvas.height },
                bottomBox: { left: canvas.width, top: topHeight + gap, width: obstacles.width, height: canvas.height }
            });
        }
    }

    for (let i = 0; i < obstacles.list.length; i++) {
        let obstacle = obstacles.list[i];
        obstacle.x -= obstacles.speed;
        obstacle.topBox.left = obstacle.x;
        obstacle.bottomBox.left = obstacle.x;

        const hitboxPoints = [
            { x: bird.x + bird.width, y: bird.y + bird.height / 2 },
            { x: bird.x + bird.width / 2, y: bird.y },
            { x: bird.x + bird.width / 2, y: bird.y + bird.height },
            { x: bird.x, y: bird.y + bird.height / 2 }
        ];

        for (let j = 0; j < hitboxPoints.length; j++) {
            const point = hitboxPoints[j];

            if (isOpaque(topObstacleImage, point, obstacle.topBox) ||
                isOpaque(bottomObstacleImage, point, obstacle.bottomBox)) {
                endGame();
                break;
            }
        }


        // if ((bird.x < (obstacle.x + obstacles.width)) && ((bird.x + bird.width) > obstacle.x) && ((bird.y < obstacle.top) || ((bird.y + bird.height) > (obstacle.top + obstacle.gap)))) {
        //     endGame();
        // }

        if (obstacle.x + obstacles.width < 0) {
            obstacles.list.shift();
            i--;
        }
    }

    if (audio.ended && obstacles.list.length === 0) {
        completeDelivery();
    }
}

function endGame() {
    gameOver = true;
    audio.pause();

    gameOverBox.showModal();
}

tryAgain.addEventListener("click", function () {
    gameOverBox.close();
    resetGame();
});

function completeDelivery() {
    deliveryComplete = true;

    canvas.hidden = true;
    audioUI.hidden = true;
    tree.hidden = false;
    snowStage.hidden = false;
    returnHome.hidden = false;

    deliveryBox.showModal();
}

placeFish.addEventListener("click", function () {
    deliveryBox.close();

    placing = true;
    tree.classList.add("placing");
    hint.hidden = false;
    hangButton.hidden = true;
    cancelButton.hidden = false;
});

function resetGame() {
    bird.y = canvas.height / 2;
    bird.velocity = 0;
    obstacles.list = [];
    score = 0;
    obstacles.displacement = 0;
    gameOver = false;
    deliveryComplete = false;

    if (audio.src) {
        audio.currentTime = 0;
        audio.load();
    }
    audioUI.hidden = false;
}


function handleInput(e) {
    if (canvas.hidden) return;

    if (e.type === "keydown" && e.code !== "Space") return;
    if (e.type === "keydown") e.preventDefault();

    if (gameOver) {
        return;
    } else {
        flap();
    }
}

//MESSAGE STUFF
function showfish(id, fish) {
    const image = document.createElement("img");
    image.src = fish.picture;
    image.className = "fish";
    image.style.left = fish.x + "%";
    image.style.top = fish.y + "%";
    image.fish = fish;
    image.dataset.id = id;
 
    tree.appendChild(image);
 
    fishCount = fishCount + 1;
    count.textContent = "Wishes: " + fishCount;
}

notebook.on("child_added", function (snapshot) {
    showfish(snapshot.key, snapshot.val());
});

introTree.addEventListener("click", function () {
    for (const element of introUI) {
        element.style.display = "none";
    }

    hangButton.hidden = true;
    tree.hidden = false;
});

hangButton.addEventListener("click", function () {
    writeBox.showModal();
});
 
function stopPlacing() {
    placing = false;
    tree.classList.remove("placing");
    hint.hidden = true;
    //hangButton.hidden = false;
    cancelButton.hidden = true;
}
 
cancelButton.addEventListener("click", function (event) {
    stopPlacing();
    endCancelBox.showModal();
});

function cancelDelivery() {
    resetGame();
    stopPlacing();

    if (gameOverBox.open) gameOverBox.close();
    if (deliveryInstructionsBox.open) deliveryInstructionsBox.close();

    canvas.hidden = true;
    audioUI.hidden = true;
    tree.hidden = true;
    pendingFish = null;

    hangButton.hidden = false;
    for (const element of introUI) {
        element.style.display = "";
    }
}

cancelDelivery1.addEventListener("click", cancelDelivery);
cancelDelivery2.addEventListener("click", cancelDelivery);
returnHome.addEventListener("click", cancelDelivery);

function viewFish(event) {
    const allFish = tree.querySelectorAll(".fish");
    for (let i = allFish.length - 1; i >= 0; i--) {
        if (isOpaque(allFish[i], event)) return allFish[i];
    }
    return null;
}

tree.addEventListener("pointermove", function (event) {
    const allFish = tree.querySelectorAll(".fish");
    let hovering = false;

    for (let i = allFish.length - 1; i >= 0; i--) {
        if (!placing && !hovering && isOpaque(allFish[i], event)) {
            allFish[i].style.pointerEvents = "auto";
            hovering = true;
        } else {
            allFish[i].style.pointerEvents = "none";
        }
    }
});

tree.addEventListener("click", function (event) {
    if (!placing) {
        const hit = viewFish(event);
        if (!hit) return;

        readfish.src = hit.fish.picture;
        readMessage.textContent = hit.fish.message;
        readName.textContent = "from " + hit.fish.name;
        readBox.showModal();
        return;
    }

    if (!placing) return;

    const box = tree.getBoundingClientRect();
    
    tapX = Math.round((event.clientX - box.left) / box.width * 100);
    tapY = Math.round((event.clientY - box.top) / box.height * 100);
 
    notebook.push({
        name: pendingFish.name.trim(),
        message: pendingFish.message.trim(),
        picture: pendingFish.picture,
        x: tapX,
        y: tapY
    });

    pendingFish = null;
    stopPlacing();

    endBox.showModal();
});

form.addEventListener("submit", function (event) {
    event.preventDefault();
    const picture = form.querySelector("input[name='fish']:checked").value;
    
    pendingFish = {
        name: nameInput.value.trim(),
        message: messageInput.value.trim(),
        picture: picture
    };
 
    messageInput.value = "";
    writeBox.close();

    birdImage.src = picture;
    deliveryInstructionsBox.showModal();
});

deliveryUnderstood.addEventListener("click", function () {
    deliveryInstructionsBox.close();

    tree.hidden = true;
    snowStage.hidden = true;
    returnHome.hidden = true;
    hangButton.hidden = true;
    audioUI.hidden = false;
    canvas.hidden = false;
    resizeCanvas();
    resetGame();

    for (const element of introUI) {
        element.style.display = "none";
    }
});

formCancel.addEventListener("click", function () {
    writeBox.close();
});
 
closeButton.addEventListener("click", function () {
    readBox.close();
});

endUnderstood.addEventListener("click", function () {
    endBox.close();
    endText.hidden = false;
});

endCancelUnderstood.addEventListener("click", function () {
    endCancelBox.close();
    endText.hidden = false;
});

//MAIN
siteHandler();