import type { Language, MissionId } from './types';

export interface MissionText {
  title: string;
  timeLabel: string;
  objectiveLabel: string;
  description: string;
}

export interface UiStrings {
  description: string;
  startMission1: string;
  selectMission: string;
  hardModeLabel: string;
  chooseMission: string;
  back: string;
  fullChapter: string;
  previewChapter: string;
  best: string;
  saved: string;
  devUnlockBtn: string;
  allUnlocked: string;
  lockMissions: string;
  enterPasswordLabel: string;
  passwordPlaceholder: string;
  unlockBtn: string;
  cancelBtn: string;
  unlockAccepted: string;
  lockedBackMessage: string;
  touchHint: string;
  // HUD
  missionWord: string;
  dusk: string;
  duskFading: string;
  deepNight: string;
  bloodMoon: string;
  stamina: string;
  lampOn: string;
  lampOff: string;
  hitFrozenBadge: string;
  slowedBadge: string;
  enemyDistractedBadge: string;
  jump: string;
  run: string;
  hit: string;
  frozen: string;
  use: string;
  lampShort: string;
  // Pause modal
  paused: string;
  resume: string;
  restartMission: string;
  returnToTitle: string;
  graphicsQuality: string;
  low: string;
  medium: string;
  high: string;
  audio: string;
  muted: string;
  on: string;
  off: string;
  hardModeShort: string;
  touchControls: string;
  auto: string;
  showDevJump: string;
  hideDevJump: string;
  // Summary modal
  survived: string;
  claimedByNight: string;
  time: string;
  objective: string;
  scares: string;
  nextMission: string;
  playAgain: string;
  tryAgain: string;
  // Aria labels
  muteAudioAria: string;
  unmuteAudioAria: string;
  pauseGameAria: string;
  interactAria: string;
  toggleLampAria: string;
  jumpAria: string;
  runAria: string;
  stopRunAria: string;
  hitAria: string;
  hitFrozenAria: string;
}

export const UI_STRINGS: Record<Language, UiStrings> = {
  en: {
    description:
      'Survival horror set among misty coconut estates, clay huts, and old folklore crossroads. Keep your oil lamp burning until dawn.',
    startMission1: 'Start Mission 1',
    selectMission: 'Select Mission',
    hardModeLabel: 'Hard Mode — Hide radar minimap',
    chooseMission: 'Choose Mission',
    back: 'Back',
    fullChapter: 'Full chapter',
    previewChapter: 'Preview chapter',
    best: 'Best',
    saved: 'Saved',
    devUnlockBtn: 'Dev unlock all missions',
    allUnlocked: 'All missions unlocked',
    lockMissions: 'Lock Missions',
    enterPasswordLabel: 'Enter password to unlock all missions',
    passwordPlaceholder: 'Password',
    unlockBtn: 'Unlock',
    cancelBtn: 'Cancel',
    unlockAccepted: 'Password accepted! All 6 missions are now unlocked.',
    lockedBackMessage: 'Missions locked back to your saved progress.',
    touchHint: 'Left thumb Move · Right thumb Look · Tap buttons for Jump, Run, Hit, Lamp & Use',
    missionWord: 'Mission',
    dusk: 'Dusk',
    duskFading: 'Dusk fading',
    deepNight: 'Deep night',
    bloodMoon: 'Blood moon',
    stamina: 'Stamina',
    lampOn: 'Lamp (On)',
    lampOff: 'Lamp (Off)',
    hitFrozenBadge: 'Hit Frozen',
    slowedBadge: 'Slowed',
    enemyDistractedBadge: 'Enemy distracted',
    jump: 'Jump',
    run: 'Run',
    hit: 'Hit',
    frozen: 'Frozen',
    use: 'Use',
    lampShort: 'Lamp',
    paused: 'Paused',
    resume: 'Resume',
    restartMission: 'Restart Mission',
    returnToTitle: 'Return to Title',
    graphicsQuality: 'Graphics Quality',
    low: 'low',
    medium: 'medium',
    high: 'high',
    audio: 'Audio',
    muted: 'Muted',
    on: 'On',
    off: 'Off',
    hardModeShort: 'Hard Mode (No Radar)',
    touchControls: 'Touch Controls',
    auto: 'auto',
    showDevJump: 'Mission Jump (Dev)',
    hideDevJump: 'Hide Mission Jump (Dev)',
    survived: 'Survived',
    claimedByNight: 'Claimed by the Night',
    time: 'Time',
    objective: 'Objective',
    scares: 'Scares',
    nextMission: 'Next Mission',
    playAgain: 'Play Again',
    tryAgain: 'Try Again',
    muteAudioAria: 'Mute audio',
    unmuteAudioAria: 'Unmute audio',
    pauseGameAria: 'Pause game',
    interactAria: 'Interact',
    toggleLampAria: 'Toggle lamp',
    jumpAria: 'Jump',
    runAria: 'Run',
    stopRunAria: 'Stop running',
    hitAria: 'Hit enemy',
    hitFrozenAria: 'Hit frozen',
  },
  si: {
    description:
      'මීදුම පිරුණු පොල් වතු, මැටි පැල්පත් සහ පැරණි ගැමි හන්දි මැද දිවෙන භීෂණ ක්‍රීඩාවක්. පහන් එළිය අරුණෝදය වන තෙක් දැල්වෙන ලෙස රැකගන්න.',
    startMission1: 'මෙහෙයුම 1 අරඹන්න',
    selectMission: 'මෙහෙයුම තෝරන්න',
    hardModeLabel: 'දුෂ්කර ක්‍රමය — රේඩාර් සිතියම සඟවන්න',
    chooseMission: 'මෙහෙයුමක් තෝරන්න',
    back: 'ආපසු',
    fullChapter: 'සම්පූර්ණ මෙහෙයුම',
    previewChapter: 'පෙරදසුන් මෙහෙයුම',
    best: 'හොඳම',
    saved: 'සුරැකි',
    devUnlockBtn: 'සියලු මෙහෙයුම් අරින්න (Dev)',
    allUnlocked: 'සියලු මෙහෙයුම් විවෘතයි',
    lockMissions: 'මෙහෙයුම් අගුළු දමන්න',
    enterPasswordLabel: 'සියලු මෙහෙයුම් විවෘත කිරීමට මුරපදය ඇතුළත් කරන්න',
    passwordPlaceholder: 'මුරපදය',
    unlockBtn: 'අරින්න',
    cancelBtn: 'අවලංගු කරන්න',
    unlockAccepted: 'මුරපදය නිවැරදියි! මෙහෙයුම් 6 ම දැන් විවෘතයි.',
    lockedBackMessage: 'මෙහෙයුම් නැවත ඔබේ සුරැකි ප්‍රගතියට අගුළු දැමුවා.',
    touchHint: 'වම් ඇඟිල්ල: ගමන් · දකුණු ඇඟිල්ල: බලන්න · පනින්න, දුවන්න, පහර දෙන්න බොත්තම් ඔබන්න',
    missionWord: 'මෙහෙයුම',
    dusk: 'හැන්දෑව',
    duskFading: 'රෑ වෙමින් පවතී',
    deepNight: 'ගැඹුරු රාත්‍රිය',
    bloodMoon: 'ලේ සඳ',
    stamina: 'ශක්තිය',
    lampOn: 'පහන (දැල්වේ)',
    lampOff: 'පහන (නිවී ඇත)',
    hitFrozenBadge: 'පහර අවහිරයි',
    slowedBadge: 'මන්දගාමී',
    enemyDistractedBadge: 'සතුරා ව්‍යාකූලයි',
    jump: 'පනින්න',
    run: 'දුවන්න',
    hit: 'පහර',
    frozen: 'අවහිරයි',
    use: 'භාවිතය',
    lampShort: 'පහන',
    paused: 'විරාමය',
    resume: 'දිගටම කරන්න',
    restartMission: 'නැවත අරඹන්න',
    returnToTitle: 'මුල් පිටුවට',
    graphicsQuality: 'දෘශ්‍ය ගුණාත්මකභාවය',
    low: 'අඩු',
    medium: 'මධ්‍යම',
    high: 'ඉහළ',
    audio: 'ශබ්දය',
    muted: 'නිහඬයි',
    on: 'සක්‍රියයි',
    off: 'අක්‍රියයි',
    hardModeShort: 'දුෂ්කර ක්‍රමය (රේඩාර් නැත)',
    touchControls: 'ස්පර්ශ පාලක',
    auto: 'ස්වයං',
    showDevJump: 'මෙහෙයුම් මාරු (Dev)',
    hideDevJump: 'මෙහෙයුම් මාරු සඟවන්න',
    survived: 'දිවි ගලවා ගත්තා',
    claimedByNight: 'රාත්‍රියට බිලි වුණා',
    time: 'කාලය',
    objective: 'ඉලක්කය',
    scares: 'බියවීම්',
    nextMission: 'ඊළඟ මෙහෙයුම',
    playAgain: 'නැවත ක්‍රීඩා කරන්න',
    tryAgain: 'නැවත උත්සාහ කරන්න',
    muteAudioAria: 'ශබ්දය නිහඬ කරන්න',
    unmuteAudioAria: 'ශබ්දය සක්‍රිය කරන්න',
    pauseGameAria: 'ක්‍රීඩාව නවත්වන්න',
    interactAria: 'භාවිතා කරන්න',
    toggleLampAria: 'පහන දල්වන්න/නිවන්න',
    jumpAria: 'පනින්න',
    runAria: 'දුවන්න',
    stopRunAria: 'දිවීම නවත්වන්න',
    hitAria: 'සතුරාට පහර දෙන්න',
    hitFrozenAria: 'පහර දීම අවහිරයි',
  },
};

export const MISSION_TEXT_SI: Record<MissionId, MissionText> = {
  1: {
    title: 'නැතිවූ ගවයින්',
    timeLabel: 'හැන්දෑව සිට රෑ දක්වා',
    objectiveLabel: 'ගාලට ගිය ගවයින්',
    description:
      'සම්පූර්ණ අඳුර වැටීමට පෙර ගැමි ගවයින් 4 දෙනාම ලී ගාල තුළට දක්කන්න. දිවගෙන ළං වුණොත් උන් බිය වී පැන යයි.',
  },
  2: {
    title: 'වලව්වේ පහන්',
    timeLabel: 'මධ්‍යම රාත්‍රිය',
    objectiveLabel: 'පහන් කොටස්',
    description:
      'පාළු වලව්ව තුළට ඇතුළු වී පහන් කොටස් 5ක් එකතු කරගන්න. අඳුරේ සැරිසරන හොල්මනෙන් ප්‍රවේශම් වන්න.',
  },
  3: {
    title: 'වෙල් යායේ මීදුම',
    timeLabel: 'අලුයම 01:30',
    objectiveLabel: 'සීනු නාද කළා',
    description:
      'මීදුමෙන් වැසුණු නියර දිගේ ගොස් සංඥා සීනු 3ක් නාද කරන්න. ඔබ බලා සිටින විට ඒ රූපය නවතී.',
  },
  4: {
    title: 'නුග ගසේ හන්දිය',
    timeLabel: 'අලුයම 03:00',
    objectiveLabel: 'දැල්වූ සලකුණු',
    description:
      'පැරණි නුග ගස වටා ඇති චාරිත්‍ර සලකුණු 4ක් දල්වන්න. මුමුණන හඬවල් ඔබේ පහන් තෙල් හා සිහිය අඩු කරයි.',
  },
  5: {
    title: 'අලුයම පලා යාම',
    timeLabel: 'අරුණෝදයට පෙර',
    objectiveLabel: 'මාර්ගයට ළඟා වුණා',
    description:
      'කුණාටුව හා ගිනි දැල් මැදින් කබොක් පාර දිගේ දුව ගොස් ප්‍රධාන පාරේ නවතා ඇති ලොරියට ළඟා වන්න.',
  },
  6: {
    title: 'අවසන් සටන',
    timeLabel: 'ලේ සඳ',
    objectiveLabel: 'පරාජය කළ සතුරන්',
    description:
      'සතුරන් 5 දෙනෙක් එකවර ඔබ පසුපස හඹා එයි. එක් අයෙකුට දෙවරක් පහර දී ඉවත් කරන්න. 11 වැනි පහරෙන් තත්පර 8කට පහර අවහිර වේ.',
  },
};

export const DEV_UNLOCK_WRONG_REACTIONS_SI: ReadonlyArray<{
  emoji: string;
  title: string;
  message: string;
}> = [
  {
    emoji: '😂',
    title: 'හා හා, හොඳ උත්සාහයක්!',
    message: 'සියලු මෙහෙයුම් අගුළු අරින්න ඔක්කොම ක්‍රීඩා කරලා දිනන්න — හොර පාරවල් නෑ!',
  },
  {
    emoji: '🤣',
    title: 'අහුවුණා හොරා!',
    message: 'පහනත් අරගෙන සියලු මෙහෙයුම් ක්‍රීඩා කරලාම අරින්න!',
  },
  {
    emoji: '👻',
    title: 'බූ! වැරදි මුරපදයක්!',
    message: 'වලව්වේ යක්කුත් ඔයාට හිනා වෙනවා! සියලු මෙහෙයුම් ක්‍රීඩා කරලා අරින්න!',
  },
  {
    emoji: '🤨',
    title: 'හොර රහසේ බැලුවද?',
    message: 'ඒ මුරපදය වෙල් මඩට ගියා! ඔක්කොම මෙහෙයුම් ක්‍රීඩා කරලා අරින්න!',
  },
];

const EXACT_RUNTIME_SI: Record<string, string> = {
  // Intro captions
  'Dusk settles over the estate. Guide all four cattle back into the timber pen.':
    'වත්ත පුරා හැන්දෑ අඳුර වැටෙනවා. ගවයින් 4 දෙනාම ලී ගාල තුළට දක්කන්න.',
  'The walauwa courtyard smells of damp lime. Collect five brass lamp parts.':
    'වලව්වේ මිදුලෙන් තෙත් හුණු ගඳක් දැනෙනවා. පිත්තල පහන් කොටස් 5ක් එකතු කරන්න.',
  'Keep your eyes on the figure in the mist. Strike all three signal bells.':
    'මීදුමේ සිටින රූපය දෙස ඇස් තබාගන්න. සංඥා සීනු 3ම නාද කරන්න.',
  'Three in the morning beneath the banyan roots. Kindle all four sigils.':
    'පාන්දර තුනයි නුග මුල් යට. චාරිත්‍ර සලකුණු 4ම දල්වන්න.',
  'First light breaks through smoke. Sprint down the cabook lane to the lorry!':
    'දුමාරය මැදින් අරුණෝදය පේනවා. කබොක් පාර දිගේ ලොරියට දුවන්න!',
  'Final Boss: All 5 spirits hunt you! Hit each twice to win. 11th hit freezes power for 8s.':
    'අවසන් සටන: සතුරන් 5 දෙනාම ඔබව ලුහුබඳිනවා! ජයගන්න එක් අයෙකුට දෙවරක් ගහන්න. 11 වැනි පහරෙන් තත්පර 8කට අවහිර වේ.',
  // Gameplay captions
  'The oil lamp is dry.': 'පහනේ තෙල් ඉවරයි.',
  'Your hitting power is restored! Strike again!': 'පහර දීමේ ශක්තිය නැවත ලැබුණා! ආයෙත් ගහන්න!',
  'Something growls between the rubber trees…': 'රබර් ගස් අතරින් මොකෙක්ද ගොරවනවා…',
  'You are not alone here.': 'ඔබ මෙතන තනියම නෙවෙයි.',
  '11th strike! Your hitting power is frozen for 8 seconds!':
    '11 වැනි පහර! තත්පර 8කට ඔබේ පහර දීමේ ශක්තිය අවහිර වුණා!',
  'Enemy eliminated! Slowed for 2 seconds before full sprint.':
    'සතුරෙක් ඉවත් කළා! වේගයෙන් දුවන්න තත්පර 2ක් මන්දගාමී වේ.',
  'Hit landed (1 left)! Slowed for 2s — enemy distracted 5s.':
    'පහර වැදුණා (තව 1යි)! තත්පර 2ක් මන්දගාමී — සතුරා තත්පර 5ක් ව්‍යාකූලයි.',
  'Direct hit! The enemy is distracted for 5 seconds.':
    'සෘජු පහරක්! සතුරා තත්පර 5කට ව්‍යාකූල වුණා.',
  'Missed — strike when the enemy is closer.':
    'වැදුණේ නෑ — සතුරා තව ළං වුණාම පහර දෙන්න.',
  'Collected a brass lamp part (+oil).': 'පිත්තල පහන් කොටසක් ලැබුණා (+තෙල්).',
  'The signal bell rings through the paddy mist.': 'සංඥා සීනු හඬ මීදුම අතරින් පැතිර ගියා.',
  'A banyan sigil ignites against the whisper.': 'මුමුණන හඬට එරෙහිව නුග සලකුණක් දැල්වුණා.',
  // Outcome reasons
  'All objectives completed before darkness closed in.': 'අඳුර වැටීමට පෙර සියලු ඉලක්ක සම්පූර්ණ කළා!',
  'Total darkness swallowed the village.': 'සම්පූර්ණ අඳුර ගම ගිලගත්තා.',
  'All five nightmares have been vanquished! Dawn belongs to you.':
    'සතුරන් 5 දෙනාම පරාජය කළා! අරුණෝදය ඔබේය!',
  'Overwhelmed by the five spirits in the blood-moon clearing.':
    'ලේ සඳ යට සතුරන් 5 දෙනාට ඔබ අහුවුණා.',
  'The shadow leopard caught you in the dark.': 'අඳුරේදී කළු දිවියා ඔබව අල්ලා ගත්තා.',
  'The entity claimed you in the mist.': 'මීදුමේදී ඒ අමුතු රූපය ඔබව අල්ලා ගත්තා.',
  // Item prompts
  'Brass Lamp Part [E]': 'පිත්තල පහන් කොටස [E]',
  'Signal Bell [E]': 'සංඥා සීනුව [E]',
  'Crossroads Sigil [E]': 'හන්දියේ සලකුණ [E]',
  'Board Escape Lorry [E]': 'ලොරියට නගින්න [E]',
};

export function translateRuntimeText(text: string | null, lang: Language): string | null {
  if (!text || lang === 'en') return text;
  const exact = EXACT_RUNTIME_SI[text];
  if (exact) return exact;

  // Dynamic template matches
  let m = text.match(/^Hitting power frozen! Wait ([0-9.]+)s…$/);
  if (m) return `පහර අවහිරයි! තත්පර ${m[1]}ක් ඉන්න…`;

  m = text.match(/^Swing missed \((\d+)\/11 before freeze\)\.$/);
  if (m) return `පහර වැදුණේ නෑ (අවහිර වීමට ${m[1]}/11).`;

  m = text.match(/^(.+) is safely inside the pen\.$/);
  if (m) return `${m[1]} ආරක්ෂිතව ගාලට ගියා.`;

  m = text.match(/^Too fast! You startled (.+)\. Walk slowly\.$/);
  if (m) return `වේගවත් වැඩියි! ${m[1]} බය වුණා. හිමින් ඇවිදින්න.`;

  m = text.match(/^(.+) turns calmly toward the pen\.$/);
  if (m) return `${m[1]} සන්සුන්ව ගාල දෙසට හැරුණා.`;

  m = text.match(/^Calm (.+) \[E\]$/);
  if (m) return `${m[1]} සන්සුන් කරන්න [E]`;

  return text;
}

export function getMissionText(
  missionId: MissionId,
  fallback: MissionText,
  lang: Language
): MissionText {
  if (lang === 'si') return MISSION_TEXT_SI[missionId] ?? fallback;
  return fallback;
}
