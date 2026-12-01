const EMOJIS  = {rock:'🪨',paper:'📄',scissors:'✂️'};
const CHOICES  = ['rock','paper','scissors'];
const BEATS    = {rock:'scissors',paper:'rock',scissors:'paper'};
const AVATAR_EMOJIS = ['🎮','👾','🦊','🐉','🦁','🐺','🦅','🤖','👻','🎯'];
const COLORS   = ['#7c6af7','#22c987','#f05f5f','#f0b429','#3b8fe8','#e060c0','#ff8c42','#5bc8c0'];

const RANKS = [
  {name:'Rookie',    min:0},
  {name:'Challenger',min:10},
  {name:'Veteran',   min:25},
  {name:'Expert',    min:50},
  {name:'Master',    min:100},
  {name:'Legend',    min:200},
];

const ACHIEVEMENTS = [
  {id:'first_win',   label:'First Win 🏅',   check:s=>s.wins>=1},
  {id:'streak3',     label:'Hot Streak 🔥',  check:s=>s.bestStreak>=3},
  {id:'streak5',     label:'On Fire 🌋',     check:s=>s.bestStreak>=5},
  {id:'win10',       label:'Deca-Win 💎',    check:s=>s.wins>=10},
  {id:'win50',       label:'Fifty Club 🏆',  check:s=>s.wins>=50},
  {id:'play20',      label:'Committed 📅',   check:s=>s.wins+s.losses+s.draws>=20},
  {id:'winrate70',   label:'Sharp 🎯',       check:s=>s.wins+s.losses>=10&&s.wins/(s.wins+s.losses)>=0.7},
];

/* ── STATE ── */
let profile = { name:'', tag:'', emoji: AVATAR_EMOJIS[0], color: COLORS[0] };
let tempProfile = {};
let wins=0,losses=0,draws=0,streak=0,bestStreak=0;
let playerFreq={rock:0,paper:0,scissors:0};
let lastPlayerChoice=null,seriesTarget=0,seriesWins=0,seriesLosses=0,gameOver=false;
let unlockedAchievements=new Set();

/* ── SETUP SCREEN BUILD ── */
function buildPicker(emojiRowId, swatchRowId, onUpdate) {
  const emojiRow = document.getElementById(emojiRowId);
  const swatchRow = document.getElementById(swatchRowId);
  emojiRow.innerHTML = '';
  swatchRow.innerHTML = '';

  AVATAR_EMOJIS.forEach(e => {
    const btn = document.createElement('button');
    btn.className = 'emo-btn' + (tempProfile.emoji === e ? ' active' : '');
    btn.textContent = e;
    btn.onclick = () => {
      tempProfile.emoji = e;
      emojiRow.querySelectorAll('.emo-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onUpdate();
    };
    emojiRow.appendChild(btn);
  });

  COLORS.forEach(c => {
    const s = document.createElement('div');
    s.className = 'swatch' + (tempProfile.color === c ? ' active' : '');
    s.style.background = c;
    s.onclick = () => {
      tempProfile.color = c;
      swatchRow.querySelectorAll('.swatch').forEach(b => b.classList.remove('active'));
      s.classList.add('active');
      onUpdate();
    };
    swatchRow.appendChild(s);
  });
}

/* ── SETUP SCREEN ── */
tempProfile = { ...profile };
buildPicker('emoji-row', 'color-swatches', updateSetupAvatar);

function updateSetupAvatar() {
  const av = document.getElementById('setup-avatar');
  av.textContent = tempProfile.emoji;
  av.style.background = tempProfile.color + '33';
  av.style.borderColor = tempProfile.color;
}
updateSetupAvatar();

const nameInput = document.getElementById('setup-name');
const tagInput  = document.getElementById('setup-tag');
const startBtn  = document.getElementById('start-btn');

function validateSetup() {
  startBtn.disabled = nameInput.value.trim().length < 2;
}
nameInput.addEventListener('input', validateSetup);

document.getElementById('start-btn').addEventListener('click', () => {
  profile.name  = nameInput.value.trim();
  profile.tag   = tagInput.value.trim() ? '@' + tagInput.value.trim().replace(/^@/, '') : '';
  profile.emoji = tempProfile.emoji;
  profile.color = tempProfile.color;
  applyProfileToGame();
  document.getElementById('screen-setup').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  renderAchievements();
});

/* ── APPLY PROFILE TO GAME ── */
function applyProfileToGame() {
  const av = document.getElementById('game-avatar');
  av.textContent = profile.emoji;
  av.style.background = profile.color + '33';
  av.style.border = '2px solid ' + profile.color;
  document.getElementById('game-name').textContent = profile.name;
  document.getElementById('game-tag').textContent  = profile.tag || 'Player';
  document.getElementById('arena-player-label').textContent = profile.name.split(' ')[0] || 'You';
}

/* ── RANK ── */
function getRank(w) {
  let rank = RANKS[0];
  for (const r of RANKS) { if (w >= r.min) rank = r; }
  return rank.name;
}

function updateRankBadge() {
  document.getElementById('rank-badge').textContent = getRank(wins);
}

/* ── ACHIEVEMENTS ── */
function renderAchievements() {
  const row = document.getElementById('achieve-row');
  row.innerHTML = '';
  ACHIEVEMENTS.forEach(a => {
    const chip = document.createElement('div');
    chip.className = 'achieve-chip' + (unlockedAchievements.has(a.id) ? ' unlocked' : '');
    chip.textContent = a.label;
    row.appendChild(chip);
  });
}

function checkAchievements() {
  const state = { wins, losses, draws, bestStreak };
  let changed = false;
  ACHIEVEMENTS.forEach(a => {
    if (!unlockedAchievements.has(a.id) && a.check(state)) {
      unlockedAchievements.add(a.id);
      changed = true;
    }
  });
  if (changed) renderAchievements();
}

/* ── GAME LOGIC ── */
function cpuChoice() {
  const diff = document.getElementById('diff').value;
  if (diff === 'random') return CHOICES[Math.floor(Math.random() * 3)];
  if (diff === 'easy') {
    if (Math.random() < 0.35) return CHOICES[Math.floor(Math.random() * 3)];
    const g = lastPlayerChoice || CHOICES[Math.floor(Math.random() * 3)];
    return Object.keys(BEATS).find(k => BEATS[k] === g);
  }
  if (diff === 'hard') {
    const total = playerFreq.rock + playerFreq.paper + playerFreq.scissors || 1;
    const probs = CHOICES.map(c => playerFreq[c] / total);
    let maxI = 0; probs.forEach((p, i) => { if (p > probs[maxI]) maxI = i; });
    if (Math.random() < 0.12) return CHOICES[Math.floor(Math.random() * 3)];
    return Object.keys(BEATS).find(k => BEATS[k] === CHOICES[maxI]);
  }
  if (diff === 'predict') {
    if (!lastPlayerChoice) return CHOICES[Math.floor(Math.random() * 3)];
    const c = Object.keys(BEATS).find(k => BEATS[k] === lastPlayerChoice);
    return Math.random() < 0.82 ? c : CHOICES[Math.floor(Math.random() * 3)];
  }
}

function getResult(p, c) { if (p === c) return 'draw'; return BEATS[p] === c ? 'win' : 'lose'; }

function updateStats() {
  document.getElementById('wins').textContent    = wins;
  document.getElementById('losses').textContent  = losses;
  document.getElementById('draws').textContent   = draws;
  document.getElementById('streak').textContent  = streak;
  document.getElementById('best-streak').textContent = bestStreak;
  document.getElementById('total').textContent   = wins + losses + draws;
  const t = wins + losses;
  document.getElementById('win-rate').textContent = t ? Math.round(wins / t * 100) + '%' : '—';
  updateRankBadge();
}

function updateRoundInfo() {
  if (!seriesTarget) { document.getElementById('round-info').innerHTML = ''; return; }
  const needed = Math.ceil(seriesTarget / 2) + 1;
  document.getElementById('round-info').innerHTML =
    `You <strong>${seriesWins}</strong> — <strong>${seriesLosses}</strong> CPU &nbsp;·&nbsp; First to <strong>${needed}</strong> wins`;
}

function checkSeries() {
  if (!seriesTarget) return false;
  const needed = Math.ceil(seriesTarget / 2) + 1;
  if (seriesWins >= needed || seriesLosses >= needed) {
    const won = seriesWins >= needed;
    const b = document.getElementById('result-banner');
    b.className = 'result-banner ' + (won ? 'win' : 'lose');
    b.textContent = won ? '🏆 ' + profile.name + ' wins the series!' : '💀 CPU wins the series!';
    document.querySelectorAll('.choice-btn').forEach(b => b.disabled = true);
    gameOver = true; return true;
  }
  return false;
}

function addHistory(result, p, c) {
  const chip = document.createElement('div');
  chip.className = 'h-chip ' + result;
  chip.textContent = EMOJIS[p] + '→' + EMOJIS[c];
  const row = document.getElementById('history-row');
  row.appendChild(chip);
  if (row.children.length > 20) row.removeChild(row.firstChild);
}

function play(playerChoice) {
  if (gameOver) return;
  const cpu = cpuChoice();
  playerFreq[playerChoice]++;
  lastPlayerChoice = playerChoice;
  const pD = document.getElementById('player-display');
  const cD = document.getElementById('cpu-display');
  pD.textContent = EMOJIS[playerChoice]; cD.textContent = EMOJIS[cpu];
  pD.className = 'choice-display'; cD.className = 'choice-display';
  void pD.offsetWidth;
  pD.classList.add('bounce'); cD.classList.add('bounce');
  document.querySelectorAll('.choice-btn').forEach(b => b.classList.toggle('selected', b.dataset.choice === playerChoice));
  const result = getResult(playerChoice, cpu);
  const banner = document.getElementById('result-banner');
  if (result === 'win') {
    wins++; streak++; seriesWins++;
    if (streak > bestStreak) bestStreak = streak;
    banner.className = 'result-banner win';
    banner.textContent = '✅ ' + profile.name.split(' ')[0] + ' wins! ' + EMOJIS[playerChoice] + ' beats ' + EMOJIS[cpu];
    setTimeout(() => pD.classList.add('win-glow'), 50);
  } else if (result === 'lose') {
    losses++; streak = 0; seriesLosses++;
    banner.className = 'result-banner lose';
    banner.textContent = '❌ CPU wins! ' + EMOJIS[cpu] + ' beats ' + EMOJIS[playerChoice];
    setTimeout(() => cD.classList.add('lose-glow'), 50);
  } else {
    draws++;
    banner.className = 'result-banner draw';
    banner.textContent = '🤝 Draw! Both chose ' + EMOJIS[playerChoice];
  }
  addHistory(result, playerChoice, cpu);
  updateStats();
  updateRoundInfo();
  checkSeries();
  checkAchievements();
}

function resetGame() {
  wins = losses = draws = streak = bestStreak = seriesWins = seriesLosses = 0;
  playerFreq = { rock: 0, paper: 0, scissors: 0 }; lastPlayerChoice = null; gameOver = false;
  document.getElementById('player-display').textContent = '🤔';
  document.getElementById('player-display').className = 'choice-display';
  document.getElementById('cpu-display').textContent = '🤖';
  document.getElementById('cpu-display').className = 'choice-display';
  document.getElementById('result-banner').textContent = 'Choose your move below';
  document.getElementById('result-banner').className = 'result-banner idle';
  document.getElementById('history-row').innerHTML = '';
  document.querySelectorAll('.choice-btn').forEach(b => { b.disabled = false; b.classList.remove('selected'); });
  unlockedAchievements.clear();
  updateStats(); updateRoundInfo(); renderAchievements();
}

/* ── EDIT MODAL ── */
document.getElementById('edit-profile-btn').addEventListener('click', () => {
  tempProfile = { ...profile };
  document.getElementById('edit-name').value = profile.name;
  document.getElementById('edit-tag').value  = profile.tag.replace('@', '');
  buildPicker('edit-emoji-row', 'edit-color-swatches', () => {});
  document.getElementById('edit-modal').classList.add('open');
});

document.getElementById('modal-cancel').addEventListener('click', () => {
  document.getElementById('edit-modal').classList.remove('open');
});

document.getElementById('modal-save').addEventListener('click', () => {
  const n = document.getElementById('edit-name').value.trim();
  const t = document.getElementById('edit-tag').value.trim();
  if (n.length < 2) return;
  profile.name  = n;
  profile.tag   = t ? '@' + t.replace(/^@/, '') : '';
  profile.emoji = tempProfile.emoji;
  profile.color = tempProfile.color;
  applyProfileToGame();
  document.getElementById('edit-modal').classList.remove('open');
});

document.getElementById('edit-modal').addEventListener('click', e => {
  if (e.target === document.getElementById('edit-modal'))
    document.getElementById('edit-modal').classList.remove('open');
});

/* ── BINDINGS ── */
document.querySelectorAll('.choice-btn').forEach(btn =>
  btn.addEventListener('click', () => play(btn.dataset.choice)));
document.getElementById('reset-btn').addEventListener('click', resetGame);
document.getElementById('rounds').addEventListener('change', function () {
  seriesTarget = parseInt(this.value);
  seriesWins = 0; seriesLosses = 0; gameOver = false;
  document.querySelectorAll('.choice-btn').forEach(b => b.disabled = false);
  document.getElementById('result-banner').textContent = 'Choose your move below';
  document.getElementById('result-banner').className = 'result-banner idle';
  updateRoundInfo();
});
document.addEventListener('keydown', e => {
  if (document.getElementById('screen-game').classList.contains('active')) {
    if (e.key === 'r' || e.key === 'R') play('rock');
    if (e.key === 'p' || e.key === 'P') play('paper');
    if (e.key === 's' || e.key === 'S') play('scissors');
  }
});

updateStats();