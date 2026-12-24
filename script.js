'use strict';

// 여기에서 음원 경로와 공포 연출 시작 시점을 바꿀 수 있습니다.
const CONFIG = {
  songPath: 'assets/%2851%29%20%5B%EC%96%B4%EB%A6%B0%EC%9D%B4%EB%8F%99%EC%9A%94%5D%20%EC%9A%B0%EB%A6%AC%20%EB%AA%A8%EB%91%90%20%EB%8B%A4%20%EA%B0%99%EC%9D%B4%20%EC%86%90%EB%BC%89%EC%9D%84%20_%20If%20you%20are%20Happy%20and%20you%20know%20it%20_%20%EC%9D%B8%EA%B8%B0%EB%8F%99%EC%9A%94%20-%20YouTube%20-%20Chrome%202026-12-23%2015-42-32.mp3',
  horrorSoundPath: 'assets/%EC%86%8C%EB%A6%AC.mp3',
  ghostGifPath: 'assets/ghost-approach.gif',
  skipStartSeconds: 6, // 원본 파일은 보존하고 재생 시작만 6초로 이동합니다.
  horrorStartTime: 33.5, // 원본 MP3 기준 초: 귀신 GIF를 시작할 시각입니다.
  horrorEndTime: 39, // 원본 MP3 기준 초: 효과음이 끝난 뒤 원곡이 이어질 위치입니다.
  clapFrames: [1, 2, 3, 4, 5, 0] // 버튼을 누르면 PNG 프레임으로 손뼉 동작을 보여 줍니다.
};

const audio = document.querySelector('#songAudio');
const horrorAudio = document.querySelector('#horrorAudio');
const stage = document.querySelector('#stage');
const startButton = document.querySelector('#startButton');
const playPauseButton = document.querySelector('#playPauseButton');
const stopButton = document.querySelector('#stopButton');
const clapButton = document.querySelector('#clapButton');
const replayButton = document.querySelector('#replayButton');
const statusLabel = document.querySelector('#statusLabel');
const playerHint = document.querySelector('#playerHint');
const progressTrack = document.querySelector('#progressTrack');
const progressFill = document.querySelector('#progressFill');
const timeLabel = document.querySelector('#timeLabel');
const ghostGif = document.querySelector('#ghostGif');
const ghostScene = document.querySelector('#ghostScene');
const ghostStopButton = document.querySelector('#ghostStopButton');
const kidsFrame = document.querySelector('#kidsFrame');
let hasStarted = false;
let animationFrame = 0;
let clapTimer = 0;
let clapAudioContext;
let horrorActive = false;
let horrorFallbackTimer = 0;

// PNG 시퀀스를 미리 읽어 버튼을 누를 때 그림이 늦게 뜨지 않게 합니다.
const clapImages = CONFIG.clapFrames.map(frameNumber => {
  const image = new Image();
  image.src = `assets/frame${frameNumber}.png`;
  return image;
});

// 파일 경로는 CONFIG에서 한 번만 설정해 쉽게 교체할 수 있습니다.
audio.src = CONFIG.songPath;
horrorAudio.src = CONFIG.horrorSoundPath;
ghostGif.src = CONFIG.ghostGifPath;

// GIF가 아직 준비되지 않았거나 경로가 틀리면 CSS로 만든 대체 그림을 보여 줍니다.
ghostGif.addEventListener('load', () => {
  ghostGif.style.display = 'block';
  ghostGif.nextElementSibling.style.display = 'none';
});
ghostGif.addEventListener('error', () => {
  ghostGif.style.display = 'none';
  ghostGif.nextElementSibling.style.display = 'grid';
});

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function setStatus(text, isPlaying = false) {
  statusLabel.lastChild.textContent = ` ${text}`;
  statusLabel.querySelector('.status-dot').classList.toggle('is-active', isPlaying);
}

function updateProgress() {
  const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  const current = audio.currentTime || 0;
  const elapsed = Math.max(0, current - CONFIG.skipStartSeconds);
  const playableDuration = Math.max(0, duration - CONFIG.skipStartSeconds);
  const percent = playableDuration > 0 ? Math.min(100, (elapsed / playableDuration) * 100) : 0;
  progressFill.style.width = `${percent}%`;
  progressTrack.setAttribute('aria-valuenow', String(Math.round(percent)));
  timeLabel.innerHTML = `${formatTime(elapsed)} <span>/</span> ${formatTime(playableDuration)}`;
}

function setHorrorScene(isVisible) {
  stage.classList.toggle('is-horror', isVisible);
  document.body.classList.toggle('is-horror', isVisible);
  document.body.classList.toggle('is-night', isVisible);
  ghostScene.setAttribute('aria-hidden', String(!isVisible));
}

// 귀신이 나오는 동안 노래를 멈추고 별도 효과음을 재생합니다.
function startHorrorSequence() {
  if (horrorActive) return;

  horrorActive = true;
  audio.pause();
  horrorAudio.currentTime = 0;
  setHorrorScene(true);
  clapButton.disabled = true;
  setStatus('깜짝 효과음 재생 중', true);
  playerHint.textContent = '동요가 잠시 멈췄어요. 효과음이 끝나면 이어서 재생됩니다.';

  horrorAudio.play().catch(() => {
    playerHint.textContent = '효과음을 재생할 수 없어요. 동요 MP3와 소리.mp3 파일을 확인해 주세요.';
    const fallbackDuration = Math.max(0, CONFIG.horrorEndTime - CONFIG.horrorStartTime) * 1000;
    horrorFallbackTimer = window.setTimeout(finishHorrorSequence, fallbackDuration);
  });
}

function finishHorrorSequence() {
  if (!horrorActive) return;

  horrorActive = false;
  window.clearTimeout(horrorFallbackTimer);
  horrorAudio.pause();
  horrorAudio.currentTime = 0;
  setHorrorScene(false);

  if (!hasStarted || audio.ended) return;

  // 효과음이 끝난 뒤 원곡은 설정된 종료 지점부터 이어서 재생합니다.
  audio.currentTime = Math.min(CONFIG.horrorEndTime, Number.isFinite(audio.duration) ? audio.duration : CONFIG.horrorEndTime);
  audio.play().then(showPlayingState).catch(() => {
    playerHint.textContent = '효과음은 끝났어요. 이어 듣기 버튼을 눌러 노래를 계속하세요.';
    playPauseButton.disabled = false;
    playPauseButton.textContent = '▶ 이어 듣기';
    setStatus('이어 듣기 대기 중');
  });
}

function updateScene() {
  if (audio.paused || audio.ended) return;

  const current = audio.currentTime;
  // 설정한 구간에 도달하면 원곡을 멈추고 효과음/귀신 장면을 시작합니다.
  const isHorror = current >= CONFIG.horrorStartTime && current < CONFIG.horrorEndTime;
  if (isHorror) {
    startHorrorSequence();
    updateProgress();
    return;
  }
  setHorrorScene(false);
  stage.classList.add('is-playing');
  stage.classList.remove('is-ended');

  // 손뼉 애니메이션은 자동 실행하지 않고 사용자가 버튼을 눌렀을 때만 재생합니다.
  clapButton.disabled = isHorror || audio.paused;
  updateProgress();
  animationFrame = window.requestAnimationFrame(updateScene);
}

function showPlayingState() {
  hasStarted = true;
  startButton.disabled = true;
  playPauseButton.disabled = false;
  stopButton.disabled = false;
  clapButton.disabled = audio.currentTime >= CONFIG.horrorStartTime && audio.currentTime < CONFIG.horrorEndTime;
  playPauseButton.textContent = 'Ⅱ 일시정지';
  playPauseButton.setAttribute('aria-label', '동요 일시정지');
  playerHint.textContent = '노래의 “손뼉” 구절에 맞춰 손뼉 버튼을 눌러 보세요!';
  document.querySelector('#stageTitle').textContent = '친구들과 함께 손뼉 짝짝!';
  stage.classList.add('is-playing');
  stage.classList.remove('is-ended');
  setStatus('노래 재생 중', true);
  window.cancelAnimationFrame(animationFrame);
  animationFrame = window.requestAnimationFrame(updateScene);
}

async function startPlayback(fromBeginning = false) {
  stage.classList.remove('is-ended');
  horrorActive = false;
  window.clearTimeout(horrorFallbackTimer);
  horrorAudio.pause();
  horrorAudio.currentTime = 0;
  setHorrorScene(false);
  try {
    // 메타데이터가 준비된 다음 6초 위치로 이동해 앞부분을 건너뜁니다.
    if (fromBeginning) {
      if (audio.readyState < 1) {
        await new Promise((resolve, reject) => {
          audio.addEventListener('loadedmetadata', resolve, { once: true });
          audio.addEventListener('error', reject, { once: true });
          audio.load();
        });
      }
      if (audio.duration <= CONFIG.skipStartSeconds) {
        throw new Error('음원 길이가 6초보다 짧습니다.');
      }
      await new Promise(resolve => {
        const seekTimeout = window.setTimeout(() => {
          audio.removeEventListener('seeked', finishSeeking);
          resolve();
        }, 2500);
        const finishSeeking = () => {
          window.clearTimeout(seekTimeout);
          resolve();
        };
        audio.addEventListener('seeked', finishSeeking, { once: true });
        audio.currentTime = CONFIG.skipStartSeconds;
        if (!audio.seeking && Math.abs(audio.currentTime - CONFIG.skipStartSeconds) < 0.05) {
          audio.removeEventListener('seeked', finishSeeking);
          window.clearTimeout(seekTimeout);
          resolve();
        }
      });
      if (Math.abs(audio.currentTime - CONFIG.skipStartSeconds) > 0.25) {
        throw new Error('음원 앞부분을 건너뛰지 못했어요. Live Server로 다시 열어 주세요.');
      }
    }
    await audio.play();
    showPlayingState();
  } catch (error) {
    setStatus('음원 파일을 확인해 주세요');
    playerHint.textContent = error.message || 'assets 폴더의 동요 MP3 파일 경로를 확인해 주세요.';
    startButton.disabled = false;
    playPauseButton.disabled = true;
    stopButton.disabled = true;
  }
}

function stopPlayback() {
  audio.pause();
  audio.currentTime = 0;
  horrorActive = false;
  horrorAudio.pause();
  horrorAudio.currentTime = 0;
  window.clearTimeout(horrorFallbackTimer);
  window.cancelAnimationFrame(animationFrame);
  window.clearTimeout(clapTimer);
  hasStarted = false;
  stage.classList.remove('is-playing', 'is-horror', 'is-ended');
  document.body.classList.remove('is-night', 'is-horror');
  ghostScene.setAttribute('aria-hidden', 'true');
  kidsFrame.src = 'assets/frame0.png';
  startButton.disabled = false;
  playPauseButton.disabled = true;
  stopButton.disabled = true;
  clapButton.disabled = true;
  playPauseButton.textContent = '▶ 재생';
  playPauseButton.setAttribute('aria-label', '동요 재생');
  document.querySelector('#stageTitle').textContent = '노래가 시작되면 친구들이 나와요!';
  playerHint.textContent = '재생 버튼을 눌러 음악회에 참여하세요.';
  setStatus('재생 대기 중');
  updateProgress();
}

// 버튼을 누르면 짧은 PNG 손뼉 동작과 낮은 음량의 박수 효과음을 재생합니다.
async function playClapSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  clapAudioContext ||= new AudioContextClass();
  if (clapAudioContext.state === 'suspended') await clapAudioContext.resume();

  const duration = 0.11;
  const buffer = clapAudioContext.createBuffer(1, clapAudioContext.sampleRate * duration, clapAudioContext.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) {
    channel[index] = (Math.random() * 2 - 1) * (1 - index / channel.length);
  }

  const source = clapAudioContext.createBufferSource();
  const filter = clapAudioContext.createBiquadFilter();
  const gain = clapAudioContext.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = 1100;
  filter.Q.value = 0.8;
  gain.gain.setValueAtTime(0.13, clapAudioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, clapAudioContext.currentTime + duration);
  source.connect(filter).connect(gain).connect(clapAudioContext.destination);
  source.start();
  source.stop(clapAudioContext.currentTime + duration);
}

function clapAlong() {
  const isHorror = audio.currentTime >= CONFIG.horrorStartTime && audio.currentTime < CONFIG.horrorEndTime;
  if (audio.paused || isHorror) return;

  window.clearTimeout(clapTimer);
  stage.classList.add('is-clapping');
  playClapSound().catch(() => {});

  let frameIndex = 0;
  const showNextFrame = () => {
    kidsFrame.src = clapImages[frameIndex].src;
    frameIndex += 1;
    if (frameIndex < clapImages.length) {
      clapTimer = window.setTimeout(showNextFrame, 135);
    } else {
      stage.classList.remove('is-clapping');
    }
  };
  showNextFrame();
}

startButton.addEventListener('click', () => startPlayback(true));
replayButton.addEventListener('click', () => startPlayback(true));
clapButton.addEventListener('click', clapAlong);
ghostStopButton.addEventListener('click', stopPlayback);
playPauseButton.addEventListener('click', async () => {
  if (audio.paused) {
    try {
      await audio.play();
      showPlayingState();
    } catch {
      playerHint.textContent = '음원 파일을 확인한 뒤 다시 시도해 주세요.';
    }
  } else {
    audio.pause();
    window.cancelAnimationFrame(animationFrame);
    clapButton.disabled = true;
    playPauseButton.textContent = '▶ 이어 듣기';
    playPauseButton.setAttribute('aria-label', '동요 이어 듣기');
    setStatus('일시정지');
  }
});
stopButton.addEventListener('click', stopPlayback);
horrorAudio.addEventListener('ended', finishHorrorSequence);

audio.addEventListener('loadedmetadata', updateProgress);
audio.addEventListener('timeupdate', updateProgress);
audio.addEventListener('ended', () => {
  window.cancelAnimationFrame(animationFrame);
  stage.classList.remove('is-playing');
  stage.classList.add('is-ended');
  document.body.classList.remove('is-night', 'is-horror');
  ghostScene.setAttribute('aria-hidden', 'true');
  startButton.disabled = false;
  playPauseButton.disabled = true;
  stopButton.disabled = true;
  clapButton.disabled = true;
  window.clearTimeout(clapTimer);
  stage.classList.remove('is-clapping');
  kidsFrame.src = 'assets/frame0.png';
  setStatus('음악회 종료');
  playerHint.textContent = '함께 들어줘서 고마워요. 다시 재생할 수 있어요.';
  updateProgress();
});
audio.addEventListener('error', () => {
  startButton.disabled = false;
  playerHint.textContent = 'assets 폴더의 동요 MP3 파일을 확인해 주세요. 음원은 직접 준비한 파일만 사용합니다.';
});

// 처음부터 재생하는 경우 외에도 재생 위치가 바뀌면 장면 상태를 다시 맞춥니다.
audio.addEventListener('seeked', () => {
  if (hasStarted && !audio.paused) updateScene();
});
