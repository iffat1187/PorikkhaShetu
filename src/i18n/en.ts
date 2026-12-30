/** Every visible word lives here, so another language can be added without changing pages. */
export const en = {
  appName: "PorikkhaSetu",
  appNameBangla: "পরীক্ষাসেতু",
  tagline: "A bridge to every exam",
  skipToContent: "Skip to content",
  demoNotice: "Demo with made-up people, centres and exams. Not connected to any exam board.",
  nav: { label: "Main", home: "Home", login: "Log in", logout: "Log out", loggedInAs: "Logged in as" },
  roles: {
    STUDENT: "Student",
    SCRIBE: "Scribe",
    OFFICER: "Exam officer",
    COORDINATOR: "Centre coordinator",
    ADMIN: "Admin",
  },
  home: {
    title: "A scribe for every paper, and a standby if plans change",
    intro:
      "PorikkhaSetu helps blind and visually impaired students in Bangladesh get an approved exam scribe before exam day.",
    cta: "Try it with a demo account",
    howTitle: "How it will work",
    steps: [
      { title: "Nominate two scribes", body: "Choose a main scribe and a standby for each paper. Problems with class or timetable are shown early." },
      { title: "Get a decision", body: "The exam officer approves or rejects each scribe and gives a reason." },
      { title: "Agree without peeking", body: "You and your scribe answer the same five questions separately. If anything differs, the app names it." },
      { title: "Sit your exam", body: "If the main scribe cannot come, your approved standby takes over after the same check." },
    ],
    status: "This app is being built during the SEU CS Spark 2026 hackathon. Demo logins work now. The steps above are being added.",
  },
  login: {
    title: "Log in",
    email: "Email",
    password: "Password",
    submit: "Log in",
    demoTitle: "Demo accounts",
    demoIntro: "Choose an account to log in straight away. No sign-up is needed.",
    demoButton: "Log in as",
    accounts: {
      student: "Student",
      scribeMain: "Scribe (main)",
      scribeStandby: "Scribe (standby)",
      officer: "Exam officer",
      coordinator: "Centre coordinator",
      admin: "Admin",
    },
    errors: {
      email: "Enter your email address, like name@example.com.",
      password: "Enter your password.",
      INVALID: "The email or password is not right. Check both and try again.",
      TOO_MANY: "Too many failed tries. Wait 10 minutes and try again.",
      UNAVAILABLE: "We could not reach the database. It may be waking up. Please try again in a few seconds.",
    },
  },
  form: { errorTitle: "There is a problem" },
  roleHome: {
    building: "This page is being built. Your login and access already work.",
    STUDENT: "Your exam papers",
    SCRIBE: "Your scribe work",
    OFFICER: "Scribe nominations",
    COORDINATOR: "Today at your centre",
    ADMIN: "Admin",
  },
  notFound: {
    title: "We could not find that page",
    body: "The address may be wrong, or the page may not be open to your account.",
    link: "Go to the home page",
  },
  error: {
    title: "Something went wrong",
    body: "The database may be waking up. Please try again in a few seconds.",
    retry: "Try again",
  },
};

export type Text = typeof en;
