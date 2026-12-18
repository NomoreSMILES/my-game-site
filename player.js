const player = document.querySelector(".player");
const canvas = player.querySelector("canvas");
const cover = player.querySelector(".player-cover");
const startButton = player.querySelector(".start-game");
const fullscreen = player.querySelector(".fullscreen");
const status = player.querySelector(".player-status");
const progress = player.querySelector("progress");
const warning = player.querySelector(".player-warning");
const build = "Build/" + encodeURIComponent(player.dataset.build);
const partyProducts = [

    "SpaceGame",

    "Pebble Platformer",

    "Mop or Drop",

    "Fishy Business",

    "Delivery Dilemmas",
];

const partyGame =

    partyProducts.includes(
        player.dataset.product
    ) &&

    window.parent !== window &&

    new URLSearchParams(
        location.search
    ).get("partyOrigin") === location.origin;
// Keep the three Unity assets on the same build when a phone cached an older game.
const arcadeRevisions = {
  "Mop or Drop": "mop-9f100cf1",
  "Fishy Business": "fish-97fd4230",
  "Delivery Dilemmas": "delivery-r3"
};
const revision = arcadeRevisions[player.dataset.product]
  ? "?build=" + arcadeRevisions[player.dataset.product]
  : player.dataset.product === "Pebble Platformer"
  ? "?build=pebble1"
  : partyGame ? "?build=party-8e3deae6" : "";
const suffix = (player.dataset.suffix || "") + revision;

if (player.dataset.splash) {
  const splashUrl = "Build/" + encodeURIComponent(player.dataset.splash);
  canvas.style.background = 'url("' + splashUrl + '") center / cover';
}

function showBanner(message, type) {
  const notice = document.createElement("div");
  notice.textContent = message;
  warning.append(notice);
  warning.hidden = false;
  if (type !== "error") {
    setTimeout(() => {
      notice.remove();
      warning.hidden = !warning.childElementCount;
    }, 5000);
  }
}

function loadUnityScript() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = build + ".loader.js" + revision;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Unity loader could not be downloaded"));
    };
    document.body.append(script);
  });
}

async function startGame() {
  startButton.disabled = true;
  fullscreen.disabled = true;
  warning.replaceChildren();
  warning.hidden = true;
  status.textContent = "Loading game...";
  progress.value = 0;
  progress.hidden = false;
  canvas.hidden = false;

  try {
    if (typeof createUnityInstance !== "function") await loadUnityScript();
    const unity = await createUnityInstance(canvas, {
      dataUrl: build + ".data" + suffix,
      frameworkUrl: build + ".framework.js" + suffix,
      codeUrl: build + ".wasm" + suffix,
      streamingAssetsUrl: "StreamingAssets",
      companyName: player.dataset.company || "No more Smiles inc",
      productName: player.dataset.product,
      productVersion: player.dataset.version,
      showBanner
    }, amount => {
      progress.value = amount;
    });

    // Enter the mobile scene through the title screen before the host countdown.
    if (partyGame && player.dataset.product === "Pebble Platformer" && !window.pebbleSession) {
      unity.SendMessage("Canvas", "StartGameMobile");
    }

    // The Mop menu's Play button calls EndScene.OnClick on Canvas.
    // Let the actual gameplay scene announce readiness, even on a slow phone.
    if (partyGame && player.dataset.product === "Mop or Drop" && !window.moreSmilesParty) {
      unity.SendMessage("Canvas", "OnClick");
    }

    if (!partyGame && typeof window.partyUnityReady === "function") {
      window.partyUnityReady(unity);
    }

    const shouldFocus = document.activeElement === startButton
      || document.activeElement === document.body;
    cover.hidden = true;
    fullscreen.disabled = false;
    fullscreen.onclick = () => unity.SetFullscreen(1);
    if (shouldFocus) canvas.focus();
  } catch (error) {
    console.error(error);
    status.textContent = "The game could not load. Try again or refresh the page.";
    canvas.hidden = true;
    progress.hidden = true;
    startButton.disabled = false;
    if (partyGame) {
      window.parent.postMessage({ type: "party-error" }, location.origin);
    }
  }
}

startButton.addEventListener("click", startGame);
if (partyGame) {
  document.body.classList.add("party-space");
  startButton.hidden = true;
  startGame();
}
