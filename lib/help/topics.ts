/**
 * Everything the Help page and the help assistant can answer. One list, so the Quick answers on the Help page and the
 * assistant never disagree. Each answer describes what TXMate does today, so change it here when the app changes.
 */

export type HelpLink = { label: string; href: string };

export type HelpTopic = {
  id: string;
  question: string;
  answer: string;
  /** Other words people use for the same thing. The assistant matches on these as well as on the question. */
  keywords: string;
  links?: readonly HelpLink[];
  /** Show the list of status dot colours under the answer. */
  showStatusKey?: boolean;
};

export const REPORT_PROBLEM_LINK: HelpLink = { label: "Report a problem", href: "/student/help?tab=report" };

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "book-session",
    question: "How do I book a session?",
    answer: "Open Find a Mate, pick an Academic Mate and choose Request support. If they offer more than one course, pick the course first. Then choose a time for the first session, whether it is a one-time session or repeats every week, add an optional message and send the request. The Academic Mate has to accept it before the session is scheduled. You can follow it under My Requests.",
    keywords: "request book booking find mate tutor tutoring support schedule weekly repeat recurring course",
    links: [{ label: "Find a Mate", href: "/student/find-academic-mate" }, { label: "My Requests", href: "/student/requests" }],
  },
  {
    id: "change-cancel-session",
    question: "How do I change or cancel a session?",
    answer: "Open the session's conversation and tap the three dots for Session options. Choose Reschedule session to suggest a new time, which the other person can accept or decline. Choose Cancel this session to cancel a session that has not happened yet. For a repeating session only that one session is cancelled. The other person is told either way.",
    keywords: "reschedule cancel change time move postpone call off session new time",
    links: [{ label: "Sessions", href: "/student/sessions" }, { label: "Reschedules", href: "/student/reschedules" }],
  },
  {
    id: "venue",
    question: "Where do I set the place we meet?",
    answer: "The Academic Mate sets the place, using Set venue or Change venue. As a student you can use Suggest a place, and the Academic Mate can accept it or choose another. The place applies to everyone booked at that same time. This is possible until the session is over or cancelled.",
    keywords: "venue location place meet where room suggest",
    links: [{ label: "Sessions", href: "/student/sessions" }],
  },
  {
    id: "group-chat",
    question: "How do group chats work?",
    answer: "When several students book the same time with one Academic Mate, the Academic Mate can start a group chat for them. TXMate only suggests it. The chat stays open while a session in the group is still ahead, then becomes read-only. The Academic Mate can turn off Students can write from the three dots at the top of the chat. In a group chat you can mention someone with @, and the Academic Mate can send an announcement that notifies everyone.",
    keywords: "group chat groups announcement mention students write mute read-only closed inactive people",
    links: [{ label: "Messages", href: "/student/messages" }],
  },
  {
    id: "reply-message",
    question: "How do I reply to a particular message?",
    answer: "On a phone, swipe the message to the left or right. On a computer, hover over the message and choose Reply. Your message then shows the one you replied to, and tapping that quote takes you to the original if it is still loaded.",
    keywords: "reply respond quote swipe answer specific selected message",
  },
  {
    id: "read-receipts",
    question: "What do the ticks under my messages mean?",
    answer: "One tick means the message was sent. Two blue ticks mean it has been seen. In a group chat the ticks turn blue once everyone has seen the message, and you can open it to see who has.",
    keywords: "ticks seen read receipt blue delivered sent double check",
  },
  {
    id: "search-messages",
    question: "How do I search my chats and groups?",
    answer: "Open Messages and use the search box at the top. It searches your chats, your groups and the messages inside them, and it matches every word you type. Choose a result to open it.",
    keywords: "search find messages chats groups look up old text",
    links: [{ label: "Messages", href: "/student/messages" }],
  },
  {
    id: "edit-message",
    question: "Can I edit a message I sent?",
    answer: "Yes, for 15 minutes after you send it. Tap the pencil next to your message. The other person sees it marked as edited.",
    keywords: "edit change fix typo message pencil sent",
  },
  {
    id: "switch-sides",
    question: "How do I switch between Student and Academic Mate?",
    answer: "Use the Student and Academic Mate switch in the menu. It changes the whole app: the dashboard, the sessions list and the navigation follow the side you pick, and TXMate remembers your choice. The Academic Mate side needs an Academic Mate profile.",
    keywords: "switch mode side toggle student academic mate dashboard teaching",
    links: [{ label: "Academic Mate dashboard", href: "/student/academic-mate/dashboard" }],
  },
  {
    id: "become-mate",
    question: "How do I become an Academic Mate?",
    answer: "Open the menu and go to Academic Mate Profile, then Verification. Finish your Academic Mate profile and add at least one course offering. Then upload an identity document (a student ID, NRC or passport) and proof of enrolment or results. An admin reviews each one and you are told the result.",
    keywords: "become mate tutor verify verification apply offering identity nrc passport approval",
    links: [{ label: "Verification", href: "/student/academic-mate/verification" }, { label: "Create your Academic Mate profile", href: "/student/academic-mate/edit" }],
  },
  {
    id: "attendance-report",
    question: "How do I get my attendance report?",
    answer: "Open Sessions and tap the Attendance report icon at the top. Pick a period, or set your own dates, then download it as a PDF or a CSV file. Each download carries a verification code.",
    keywords: "attendance report download pdf csv history proof",
    links: [{ label: "Attendance report", href: "/student/reports" }],
  },
  {
    id: "verify-report",
    question: "How can someone check that my attendance report is genuine?",
    answer: "Every PDF and CSV you download has a verification code, such as TXM-ABCD-EFGH-JKMN. The PDF also has a QR code at the top of the first page. Whoever you give the report to can scan the QR code, or enter the code on the TXMate verify page, to confirm that TXMate issued it and to see the figures it recorded. If the figures on the page differ from the document, the document has been changed.",
    keywords: "verify genuine authentic check code qr fake forged report",
  },
  {
    id: "student-status",
    question: "How do I change my status to Awaiting graduation or Graduate?",
    answer: "Open Settings and choose Student status. Choose the new status, enter the year, and upload one or two documents as proof, such as a completion letter, your results or your degree certificate. An admin reviews it and you get a notice with the decision. Your current status stays until the request is approved. If it is declined, the notice gives the reason and you can send a new request. You can withdraw a request that is still waiting.",
    keywords: "status graduate graduation awaiting completed finished alumni change proof certificate",
    links: [{ label: "Settings", href: "/student/settings" }],
  },
  {
    id: "status-dots",
    question: "What do the coloured dots on profile pictures mean?",
    answer: "The dot shows where the person is in their studies and on TXMate. You see it on profiles, in Find a Mate and in your conversations. In a conversation the dot changes colour while messaging is paused or closed, and goes back when it reopens.",
    keywords: "dot colour color green yellow grey status circle picture avatar meaning",
    showStatusKey: true,
  },
  {
    id: "forgot-password",
    question: "I forgot my password.",
    answer: "On the sign-in page choose Forgot password and follow the link we email you.",
    keywords: "password forgot reset lost sign in login cannot access account",
    links: [{ label: "Reset your password", href: "/forgot-password" }],
  },
] as const;
