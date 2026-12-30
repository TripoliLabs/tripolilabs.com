/**
 * The pages where people write to us, in both languages. The forms, the function that
 * receives them and the issue it writes on GitHub all read the questions from here.
 */
export interface Field {
  name: string;
  label: string;
  hint?: string;
  rows?: number;
  needed?: boolean;
  options?: string[];
}
interface Form {
  link: string;
  title: string;
  intro: string;
  fields: Field[];
  send: string;
}
export type Kind = 'propose' | 'ask' | 'report' | 'offer' | 'help';

/** What becomes a public issue. The rest only reaches the team: it is about where someone lives, or how to reach them. */
export const OPEN: Kind[] = ['propose', 'ask', 'report'];
/** The pages with a form of their own. `help` stands on the page of a task. */
export const PAGES = ['tasks', 'propose', 'ask', 'report', 'offer'] as const;
export const LIMIT = { line: 120, text: 4000 };

const en = {
  tasks: {
    link: 'Pick an open task',
    title: 'Pick an open task.',
    intro: 'This is what we are working on. Open one to read about it, and tell us if you want to help. The tasks are written in English.',
    loading: 'Loading the tasks…',
    none: 'There are no open tasks right now.',
    failed: 'The tasks could not be loaded. Try again in a moment.',
    start: 'good to start with',
    taken: 'someone is on it',
  },
  propose: {
    link: 'Propose a project',
    title: 'Propose a project.',
    intro: 'Start from what Tripoli needs. A rough idea is enough, in Arabic or English.',
    fields: [
      { name: 'title', label: 'Your idea in one line', needed: true },
      { name: 'need', label: 'What does Tripoli need?', hint: 'The problem, and who has it.', rows: 5, needed: true },
      { name: 'idea', label: 'What could we build?', rows: 4 },
      { name: 'part', label: 'How would you like to help?', hint: '“I can’t” is a fine answer too.', rows: 2 },
    ],
    send: 'Send the idea',
  } as Form,
  ask: {
    link: 'Ask a question',
    title: 'Ask us anything.',
    intro: 'About TripoliLabs, about a project, or about how to join. In Arabic or English.',
    fields: [
      { name: 'title', label: 'Your question', needed: true },
      { name: 'more', label: 'Anything we should know', rows: 5 },
    ],
    send: 'Send the question',
  } as Form,
  report: {
    link: 'Report a problem',
    title: 'Report a problem.',
    intro: 'Something broken, wrong or hard to use? Tell us, even if you are not sure.',
    fields: [
      { name: 'about', label: 'What is it about?', options: ['Atrigrid', 'Eye in orbit', 'This website', 'Something else'], needed: true },
      { name: 'title', label: 'The problem in one line', needed: true },
      { name: 'more', label: 'What happened?', hint: 'What you did, what you saw, and on which phone or computer.', rows: 5, needed: true },
    ],
    send: 'Send the report',
  } as Form,
  offer: {
    link: 'Offer a roof or balcony',
    title: 'Offer a roof or balcony.',
    intro: 'A sensor is a small box that runs on sunlight. It needs a spot in the open, and nothing from your home.',
    fields: [
      { name: 'area', label: 'Which area?', hint: 'The neighbourhood is enough. We don’t need your address yet.', needed: true },
      { name: 'spot', label: 'What is the spot like?', hint: 'Roof or balcony, which floor, and whether it gets sun.', rows: 4, needed: true },
    ],
    send: 'Offer the spot',
  } as Form,
  help: {
    link: '',
    title: 'Want to help with this?',
    intro: 'Tell us, and someone from the team will write to you and help you start.',
    fields: [{ name: 'part', label: 'What can you do, and what would you like to learn?', rows: 3 }],
    send: 'I want to help',
  } as Form,
  you: {
    name: 'Your name',
    nameHint: 'It appears next to your message. Leave it empty to stay anonymous.',
    namePrivate: 'Your name',
    contact: 'Phone or email',
    contactHint: 'Only the team sees this. Leave it empty if you don’t want us to contact you.',
    contactPrivate: 'So that we can answer you.',
    optional: 'optional',
  },
  open: 'Your message will be public on this website and on GitHub. Don’t write anything private in it.',
  shut: 'Only the TripoliLabs team sees this. Nothing here is published.',
  sending: 'Sending…',
  errors: {
    missing: 'Please fill in the fields that are not optional.',
    long: 'That is too long. Please shorten it.',
    busy: 'We are receiving too many messages at the moment. Please try again in an hour. Your text is still here.',
    failed: 'It was not sent, and that is our fault. Your text is still here, so please try again in a moment.',
  },
  thread: {
    title: 'Conversation',
    received: 'We got it. Thank you.',
    keep: 'This is the page of your message. Keep its link: our answers will appear here.',
    loading: 'Loading…',
    missing: 'There is nothing at this address.',
    failed: 'This could not be loaded. Try again in a moment.',
    quiet: 'No answers yet.',
    closed: 'Closed',
    site: 'From the website',
    github: 'See it on GitHub',
    script: 'This page needs JavaScript. You can read the same thing on GitHub.',
  },
  sent: { title: 'We got it. Thank you.', body: 'Someone from the team will contact you.', back: 'Back to the start' },
  through: 'Sent through',
  also: 'You can also',
};

const ar: typeof en = {
  tasks: {
    link: 'اختر مهمّة مفتوحة',
    title: 'اختر مهمّة مفتوحة.',
    intro: 'هذا ما نعمل عليه الآن. افتح أيّ مهمّة لتقرأ عنها، وأخبرنا إن أردت المساعدة. المهام مكتوبة بالإنجليزية.',
    loading: 'جارٍ تحميل المهام…',
    none: 'لا توجد مهام مفتوحة الآن.',
    failed: 'تعذّر تحميل المهام. حاول مجدّداً بعد قليل.',
    start: 'مناسبة للبداية',
    taken: 'هناك من يعمل عليها',
  },
  propose: {
    link: 'اقترح مشروعاً',
    title: 'اقترح مشروعاً.',
    intro: 'ابدأ ممّا تحتاج إليه طرابلس. تكفي فكرة أولية، بالعربية أو بالإنجليزية.',
    fields: [
      { name: 'title', label: 'فكرتك في سطر واحد', needed: true },
      { name: 'need', label: 'ما الذي تحتاج إليه طرابلس؟', hint: 'المشكلة، ومن يعاني منها.', rows: 5, needed: true },
      { name: 'idea', label: 'ماذا يمكن أن نبني؟', rows: 4 },
      { name: 'part', label: 'كيف تحبّ أن تساعد؟', hint: '«لا أستطيع» جواب مقبول أيضاً.', rows: 2 },
    ],
    send: 'أرسل الفكرة',
  },
  ask: {
    link: 'اسأل سؤالاً',
    title: 'اسألنا ما تريد.',
    intro: 'عن TripoliLabs أو عن أحد المشاريع أو عن كيفية المشاركة، بالعربية أو بالإنجليزية.',
    fields: [
      { name: 'title', label: 'سؤالك', needed: true },
      { name: 'more', label: 'هل من شيء آخر يجب أن نعرفه؟', rows: 5 },
    ],
    send: 'أرسل السؤال',
  },
  report: {
    link: 'أبلغ عن مشكلة',
    title: 'أبلغ عن مشكلة.',
    intro: 'هل وجدت شيئاً معطّلاً أو خاطئاً أو صعب الاستخدام؟ أخبرنا، حتى لو لم تكن متأكّداً.',
    fields: [
      { name: 'about', label: 'بمَ تتعلّق المشكلة؟', options: ['أتريغريد', 'طرابلس من الفضاء', 'هذا الموقع', 'شيء آخر'], needed: true },
      { name: 'title', label: 'المشكلة في سطر واحد', needed: true },
      { name: 'more', label: 'ماذا حدث؟', hint: 'ماذا فعلت، وماذا رأيت، وعلى أيّ هاتف أو كمبيوتر.', rows: 5, needed: true },
    ],
    send: 'أرسل البلاغ',
  },
  offer: {
    link: 'اعرض سطحاً أو شرفة',
    title: 'اعرض سطحاً أو شرفة.',
    intro: 'المستشعر علبة صغيرة تعمل بالطاقة الشمسية. يحتاج إلى مكان مكشوف، ولا يحتاج إلى أيّ شيء من منزلك.',
    fields: [
      { name: 'area', label: 'في أيّ منطقة؟', hint: 'يكفي اسم الحيّ. لا نحتاج إلى عنوانك الآن.', needed: true },
      { name: 'spot', label: 'كيف هو المكان؟', hint: 'سطح أو شرفة، وفي أيّ طابق، وهل تصله الشمس.', rows: 4, needed: true },
    ],
    send: 'اعرض المكان',
  },
  help: {
    link: '',
    title: 'هل تريد المساعدة في هذه المهمّة؟',
    intro: 'أخبرنا، وسيتواصل معك أحد أعضاء الفريق ويساعدك على البدء.',
    fields: [{ name: 'part', label: 'ماذا تستطيع أن تفعل، وماذا تحبّ أن تتعلّم؟', rows: 3 }],
    send: 'أريد المساعدة',
  },
  you: {
    name: 'اسمك',
    nameHint: 'يظهر مع رسالتك. اتركه فارغاً إن أردت ألّا يُعرف من أنت.',
    namePrivate: 'اسمك',
    contact: 'رقم هاتفك أو بريدك الإلكتروني',
    contactHint: 'لا يراه إلا الفريق. اتركه فارغاً إن كنت لا تريد أن نتواصل معك.',
    contactPrivate: 'كي نتمكّن من الردّ عليك.',
    optional: 'اختياري',
  },
  open: 'ستظهر رسالتك للجميع على هذا الموقع وعلى GitHub، فلا تكتب فيها أيّ معلومات خاصة.',
  shut: 'لا يرى هذا إلا فريق TripoliLabs، ولن ننشر منه شيئاً.',
  sending: 'جارٍ الإرسال…',
  errors: {
    missing: 'املأ من فضلك كل الحقول غير الاختيارية.',
    long: 'النصّ طويل جداً. اختصره من فضلك.',
    busy: 'تصلنا رسائل كثيرة الآن. حاول مجدّداً بعد ساعة. ما كتبته لا يزال هنا.',
    failed: 'لم تُرسل رسالتك، والخطأ من عندنا. ما كتبته لا يزال هنا، فحاول مجدّداً بعد قليل.',
  },
  thread: {
    title: 'محادثة',
    received: 'وصلتنا رسالتك. شكراً لك.',
    keep: 'هذه صفحة رسالتك. احتفظ برابطها، فستظهر أجوبتنا هنا.',
    loading: 'جارٍ التحميل…',
    missing: 'لا يوجد شيء على هذا العنوان.',
    failed: 'تعذّر تحميل الصفحة. حاول مجدّداً بعد قليل.',
    quiet: 'لا أجوبة بعد.',
    closed: 'مغلقة',
    site: 'من الموقع',
    github: 'شاهدها على GitHub',
    script: 'تحتاج هذه الصفحة إلى JavaScript. يمكنك قراءة المحتوى نفسه على GitHub.',
  },
  sent: { title: 'وصلتنا رسالتك. شكراً لك.', body: 'سيتواصل معك أحد أعضاء الفريق.', back: 'العودة إلى البداية' },
  through: 'أُرسلت عبر',
  also: 'يمكنك أيضاً أن',
};

export default { en, ar };
