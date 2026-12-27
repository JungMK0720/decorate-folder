import ja from "./text.ja";

// 화면에 나오는 글은 모두 여기에 [한국어, 영어]로 적는다. 다른 언어는 text.ja.ts처럼 따로 둔다. err로 시작하는 것은 Rust가 보내는 이름이다.
const texts = {
  appName: ["폴더 꾸미기", "Decorate Folder"],
  chooseFirst: ["먼저 디자인을 골라 주세요", "Pick a design first"],
  noPicture: ["그림 빼기", "No picture"],
  cYellow: ["노랑", "Yellow"],
  cCoral: ["코랄", "Coral"],
  cMint: ["민트", "Mint"],
  cSky: ["하늘", "Sky"],
  cViolet: ["보라", "Violet"],
  cChoco: ["초코", "Choco"],
  cPink: ["분홍", "Pink"],
  chooseTitle: ["함께할 강아지를 골라요", "Pick your puppy buddy"],
  chooseDesc: ["설정에서 언제든 바꿀 수 있어요.", "You can switch anytime in Settings."],
  poodle: ["푸들", "Poodle"],
  poodleHello: ["만나서 반가워요. 곁에서 차근차근 도울게요.", "Nice to meet you. I'll help you step by step."],
  maltese: ["말티즈", "Maltese"],
  malteseHello: ["어서 와요! 심심한 폴더들 같이 꾸며 볼까요?", "Welcome! Shall we dress up those plain folders?"],
  chooseGo: ["함께 시작해요", "Let's start"],
  tutorialTitle: ["연습 폴더에 옷을 입혀 봐요", "Try dressing up a practice folder"],
  tutorialDesc: ["안심해요. 진짜 폴더는 바뀌지 않아요.", "Don't worry, your real folders stay untouched."],
  tutorialPick: ["하나 골라서 눌러 봐요!", "Click one to try it on!"],
  tutorialNice: ["잘 어울려요! 언제든 원래대로 돌릴 수 있어요.", "Looks lovely! You can reset it anytime."],
  tutorialGo: ["내 폴더 꾸미러 가기", "Decorate my folders"],
  skip: ["건너뛰기", "Skip"],
  homeTitle: ["꾸밀 폴더를 여기에 놓아요", "Drop a folder here"],
  homeDesc: ["폴더를 끌어다 놓거나 아래에서 골라요.", "Drag a folder in, or pick one below."],
  homePick: ["폴더 고르기", "Pick folder"],
  dropHere: ["여기에 놓아요", "Drop it here"],
  pictureFirst: ["그림은 챙겨 뒀어요. 이제 꾸밀 폴더를 놓아요.", "Got your picture. Now drop a folder to decorate."],
  listLink: ["꾸민 폴더 보기", "Decorated folders"],
  settings: ["설정", "Settings"],
  back: ["돌아가기", "Back"],
  tabRecommend: ["추천", "Picks"],
  tabColor: ["색상", "Color"],
  tabEmoji: ["이모지", "Emoji"],
  tabPhoto: ["사진", "Photo"],
  tabMine: ["내 디자인", "My designs"],
  adjust: ["자세히 조절", "Adjust"],
  adjustDone: ["조절 끝내기", "Done"],
  apply: ["적용하기", "Apply"],
  restore: ["원래대로", "Reset"],
  moreFolders: ["{name} 외 {n}개", "{name} +{n} more"],
  bubblePoodle: ["마음에 드는 걸 골라요. 잘 어울릴 거예요.", "Pick what you like. It'll look great."],
  bubbleMaltese: ["이건 어때요? 이것저것 눌러 봐요!", "How about this one? Try clicking around!"],
  bubbleDrag: ["그림을 끌거나 화살표 키로 옮겨요.", "Drag or use arrow keys to move."],
  folderColor: ["폴더 색", "Folder color"],
  customColor: ["다른 색 고르기", "Pick a color"],
  stickerSize: ["그림 크기", "Picture size"],
  center: ["가운데로", "Center"],
  removeBackground: ["사진 배경 지우기", "Remove background"],
  pictureOnly: ["폴더 없이 그림만", "Picture only"],
  saveMine: ["내 디자인 저장", "Save design"],
  saved: ["내 디자인에 저장했어요.", "Saved to My designs."],
  saveFull: ["저장할 자리가 가득 찼어요. 안 쓰는 디자인을 지워 주세요.", "Your list is full. Please remove an old design first."],
  mineEmpty: ["아직 저장한 디자인이 없어요.", "No saved designs yet."],
  mineExport: ["내보내기", "Export"],
  mineImport: ["가져오기", "Import"],
  mineFile: ["폴더 꾸미기 디자인", "Decorate Folder designs"],
  exported: ["디자인 {n}개를 파일로 저장했어요.", "Designs saved to a file: {n}."],
  imported: ["디자인 {n}개를 가져왔어요.", "Designs imported: {n}."],
  importNothing: ["새로 가져올 디자인이 없어요. 이미 다 있어요.", "No new designs to import. You already have them all."],
  remove: ["지우기", "Remove"],
  photoPick: ["내 사진 고르기", "Pick photo"],
  photoDesc: ["사진이나 ICO 파일을 끌어다 놓거나 Ctrl+V로 붙여넣어도 돼요.", "Drop a photo or ICO file here, or paste an image with Ctrl+V."],
  photoOnFolder: ["폴더에 얹기", "On folder"],
  photoAsFolder: ["사진 그대로", "Photo only"],
  photoOther: ["다른 사진 고르기", "Another photo"],
  emojiOwn: ["직접 입력 (글자도 돼요)", "Type your own (letters work too)"],
  makeTitle: ["ICO 파일 만들기", "Make ICO files"],
  makeDesc: ["그림이나 그림이 든 폴더를 놓으면 ICO 파일로 바꿔 줘요. 원본 그림은 그대로 있어요.", "Drop pictures or a folder of pictures to turn them into ICO files. Your original pictures stay as they are."],
  makeWorking: ["ICO 파일로 바꾸고 있어요", "Making ICO files..."],
  makeDone: ["ICO 파일 {n}개를 만들었어요", "ICO files made: {n}"],
  makeWhere: ["만든 파일은 {name} 폴더에 담아 두었어요.", "Your new files are saved in the {name} folder."],
  makeAgain: ["또 바꾸기", "Make more"],
  makeNothing: ["바꿀 수 있는 그림이 없어요.", "There are no pictures to convert."],
  doneTitle: ["완성했어요!", "All done!"],
  doneDesc: ["폴더 {n}개를 꾸몄어요. 바로 안 보이면 F5를 눌러 봐요.", "Decorated {n}. Press F5 if it doesn't show right away."],
  doneShow: ["폴더 보러 가기", "Open folder"],
  doneAgain: ["다른 폴더 꾸미기", "Decorate another"],
  saveAsk: ["만든 ICO 파일을 따로 저장할까요? 저장하지 않아도 폴더 아이콘은 그대로예요.", "Save a copy of the ICO file? Your folder icon stays the same either way."],
  saveYes: ["따로 저장", "Save ICO"],
  saveNo: ["남기지 않기", "Discard"],
  saveDone: ["ICO 파일을 따로 저장했어요.", "ICO file saved."],
  saveSkipped: ["ICO 파일은 따로 남기지 않았어요.", "No extra ICO file was kept."],
  listTitle: ["꾸민 폴더", "Decorated folders"],
  listEmpty: ["아직 꾸민 폴더가 없어요.", "No decorated folders yet."],
  listChange: ["다시 꾸미기", "Change"],
  restored: ["폴더 {n}개를 원래대로 돌렸어요.", "Restored {n} to original."],
  failed: ["{n}개는 바꾸지 못했어요: {why}", "Couldn't update {n}: {why}"],
  friend: ["함께하는 강아지", "Puppy buddy"],
  theme: ["화면 테마", "Theme"],
  themeSystem: ["시스템 설정", "System"],
  themeLight: ["밝은 화면", "Light"],
  themeDark: ["어두운 화면", "Dark"],
  language: ["언어", "Language"],
  motion: ["움직임 효과", "Animations"],
  tutorialAgain: ["연습 다시 보기", "Practice tutorial"],
  tutorialAgainGo: ["다시 보기", "Replay"],
  restoreAll: ["모두 원래대로", "Reset all"],
  restoreAllAsk: ["한 번 더 누르면 돌려요", "Click again to reset"],
  about: ["버전 {name} · 무료 오픈소스 (GPL-3.0)", "Version {name} · Free open source (GPL-3.0)"],
  support: ["응원하기", "Support this app"],
  supportAsk: ["오픈소스가 마음에 든다면 별을 달아 주세요.", "Like this open-source app? Give it a star!"],
  star: ["별 달기", "Star on GitHub"],
  coffee: ["커피 한 잔", "Buy a coffee"],
  opensBrowser: ["인터넷 브라우저에서 {name} 페이지를 열어요", "Opens {name} in your browser"],
  license: ["라이선스", "License"],
  licenseView: ["보기", "View"],
  licenseOthers: ["글꼴과 라이브러리", "Fonts & Libraries"],
  licenseDesc: ["폴더 꾸미기는 누구나 무료로 쓰고, 고치고, 함께 나눌 수 있는 오픈소스 앱이에요.", "Decorate Folder is a free open-source app that anyone can use, change, and share."],
  errPicture: ["이 그림은 열 수 없어요. PNG, JPG, GIF, BMP, WebP, ICO를 쓸 수 있어요.", "Can't open this image. Try PNG, JPG, GIF, BMP, WebP, or ICO."],
  nothingUseful: ["폴더나 그림만 놓을 수 있어요.", "Please drop a folder or an image."],
  errNotFolder: ["폴더를 찾을 수 없어요", "Can't find this folder"],
  errDriveRoot: ["드라이브 전체는 꾸밀 수 없어요", "Can't decorate a whole drive"],
  errSystemFolder: ["Windows가 쓰는 폴더예요", "This folder is used by Windows"],
  errNotOurs: ["이 앱으로 꾸민 폴더가 아니에요", "This folder wasn't decorated here"],
  errDesigns: ["이 앱에서 내보낸 디자인 파일이 아니거나 망가졌어요.", "Not a design file from this app, or it's damaged."],
  dFace: ["방긋", "Smile"],
  dLeft: ["산책", "Walk"],
  dRight: ["마중", "Greet"],
  dJump: ["폴짝", "Hop"],
  dBack: ["뒷모습", "Back view"],
  dFront: ["얌전", "Calm"],
  dPhoto: ["사진", "Photo"],
  dMusic: ["음악", "Music"],
  dGame: ["게임", "Game"],
  dStudy: ["공부", "Study"],
  dWork: ["일", "Work"],
  dTravel: ["여행", "Travel"],
  dFlower: ["꽃", "Flower"],
  dStar: ["별", "Star"],
  dHeart: ["하트", "Heart"],
  dCloud: ["구름", "Cloud"],
  dDocs: ["문서", "Docs"],
  dDownload: ["내려받기", "Downloads"],
  dCode: ["코드", "Code"],
  dSport: ["운동", "Sports"],
  dHealth: ["건강", "Health"],
  dFamily: ["가족", "Family"],
  dCook: ["요리", "Cooking"],
  dMovie: ["영화", "Movies"],
  dMoney: ["돈", "Money"],
  dHome: ["집", "Home"],
  dGift: ["선물", "Gift"],
  dArt: ["그림", "Art"],
} as const;

export type Key = keyof typeof texts;

/** 언어를 더하려면 여기에 이름을 적고, 한국어와 영어가 아니면 src/text.ja.ts처럼 파일을 만들어 more에 넣는다. */
export const LANGUAGES = { ko: "한국어", en: "English", ja: "日本語" } as const;
export type Language = keyof typeof LANGUAGES;
const more: Partial<Record<Language, Partial<Record<Key, string>>>> = { ja };

let language: Language = "ko";

/** 처음 켰을 때는 Windows 언어를 따르고, 없는 언어면 영어로 보인다. */
export function firstLanguage(): Language {
  const code = navigator.language.split("-")[0];
  return code in LANGUAGES ? (code as Language) : "en";
}

export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
}

/** 번역이 빠진 글은 영어로 보인다. */
export function t(key: Key, values: Record<string, string | number> = {}): string {
  const text = language === "ko" ? texts[key][0] : (more[language]?.[key] ?? texts[key][1]);
  return text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

/** Rust가 준 오류. 아는 이름이면 풀어 쓰고, 아니면 Windows가 준 말을 그대로 보인다. */
export function reason(error: unknown): string {
  const name = String(error);
  return name in texts ? t(name as Key) : name;
}
