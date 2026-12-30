/** The words that are the cube school's own. Everything else in i18n/ is shared by every game. */
export const GAME_ID = "cube";
export const STORAGE_PREFIX = "cube";
export const SETTINGS_PREFIX = "cube";
export const SCHOOL_NAME_EN = "Cube School";
export const SCHOOL_TITLE_EN = "Cube School";
/** What the teacher says when the hint button is pressed. */
export const HINT_LINE = { vi: "Hãy làm theo lượt xoay đang sáng nhé.", en: "Follow the turn that is lit up." };

/** Lines of the teacher that speak of a board and pieces in the other games: said the cube's way here. */
export const REACTION_WORDS = {
  hall: {
    plain: { vi: "Chào mừng bạn đến với Trường Rubik! Hãy chọn một bài học nhé.", en: "Welcome to the Cube School! Pick a lesson to begin." },
    named: { vi: "Chào mừng {name} đến với Trường Rubik! Hãy chọn một bài học nhé.", en: "Welcome to the Cube School, {name}! Pick a lesson to begin." },
  },
  retry1: {
    plain: { vi: "Chưa đúng rồi. Cô xoay trả lại, mình thử lại nhé!", en: "Not quite. I have turned it back. Let's try again!" },
    named: { vi: "Chưa đúng rồi, {name} ơi. Cô xoay trả lại, mình thử lại nhé!", en: "Not quite, {name}. I have turned it back. Let's try again!" },
  },
  stars3: {
    plain: { vi: "Không sai lượt nào và không cần gợi ý. Ba sao vàng!", en: "No wrong turns and no hints. Three gold stars!" },
  },
  byeLast: {
    plain: { vi: "Bạn đã học xong cả Trường Rubik. Tạm biệt, hẹn gặp bạn ở phòng luyện tập!", en: "You have finished the whole Cube School. Goodbye, see you in the practice room!" },
    named: { vi: "{name} đã học xong cả Trường Rubik. Tạm biệt, hẹn gặp {name} ở phòng luyện tập!", en: "You have finished the whole Cube School, {name}. Goodbye, see you in the practice room!" },
  },
};

export const GAME_TEXT: Record<"vi" | "en", Record<string, string>> = {
  vi: {
    "app.title": "Khối Vuông Chiến Binh",
    "app.docTitle": "Khối Vuông Chiến Binh — Trường dạy xoay Rubik",
    "menu.kicker": "Sáu mặt, sáu màu, một cách giải",
    "menu.tagline": "Học xoay Rubik từ 2x2 tới 7x7, Megaminx, Square-1 và khối Gương",
  },
  en: {
    "app.title": "Cube Warriors",
    "app.docTitle": "Cube Warriors — a school for the twisty cube",
    "menu.kicker": "Six sides, six colours, one way through",
    "menu.tagline": "Learn every cube from 2x2 to 7x7, the Megaminx, the Square-1 and the Mirror cube",
  },
};
