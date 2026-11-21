export interface Candidate {
  id: string;
  name: string;
  position: string;
  department: string;
  faculty: string;
  party: string;
  independentColor?: string;
  photo: string;
  bannerImage?: string;
  manifesto: string;
  manifestoPdfDataUrl?: string;
  manifestoPdfName?: string;
  shortManifesto: string;
  achievements?: CandidateAchievement[];
  votes: number;
  year: string;
}

export interface CandidateAchievement {
  year: string;
  title: string;
  description: string;
  tag?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string;
  type: "info" | "urgent" | "result";
  approvalStatus?: "approved" | "pending" | "rejected";
  createdByRole?: "superadmin" | "polling_officer";
  createdByUsername?: string;
  stationId?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export const ELECTION_TITLE = "UTGSU";
export const ELECTION_YEAR = "2026";

export const positions = [
  "President",
  "Vice President",
  "Secretary General",
  "Finance Minister",
  "Information & Communications Minister",
  "Education & Research Minister",
  "Welfare & Culture Minister",
  "Technical & Logistics Minister",
  "Agriculture & Environment Minister",
  "Gender & Health Minister",
  "Sports Minister",
  "Auditor General",
  "Justice Minister",
];

export const candidates: Candidate[] = [
  {
    id: "1",
    name: "Amadou Jallow",
    position: "President",
    department: "Computer Science",
    faculty: "School of Information communication and Technology",
    party: "Alliance",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Amadou&backgroundColor=b6e3f4",
    shortManifesto:
      "Building a transparent student government with digital innovation.",
    manifesto:
      "I believe in the power of technology to transform our university experience. My plan includes digitizing student services, creating a transparent budget system, and establishing a student innovation hub. Together, we can build a campus that prepares us for the future while addressing the challenges of today. I will fight for better internet access, improved library resources, and stronger connections with industry partners.",
    votes: 842,
    year: "4th year",
  },
  {
    id: "2",
    name: "Fatou Ceesay",
    position: "President",
    department: "Law",
    faculty: "Faculty of Law",
    party: "Coalition",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Fatou&backgroundColor=ffd5dc",
    shortManifesto: "Championing student rights and welfare for all.",
    manifesto:
      "As a law student, I understand the importance of rights and fair representation. My presidency will focus on establishing a student legal aid clinic, improving campus safety, reforming the grievance system, and ensuring every student's voice is heard. I will advocate for scholarship expansion, mental health services, and a more inclusive campus culture that celebrates our diversity.",
    votes: 756,
    year: "3rd year",
  },
  {
    id: "11",
    name: "Safiatu Sowe",
    position: "President",
    department: "Public Administration",
    faculty: "School of Business and Public Administration",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Safiatu&backgroundColor=fde68a",
    shortManifesto: "Student-first leadership focused on fairness and access.",
    manifesto:
      "My campaign is grounded in fairness, student access, and practical reforms. I want to improve student support systems, strengthen communication between leadership and the student body, and ensure every faculty is heard in union decision-making.",
    votes: 214,
    year: "2nd year",
  },
  {
    id: "12",
    name: "Baboucarr Jammeh",
    position: "President",
    department: "Economics",
    faculty: "School of Business and Public Administration",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Baboucarr&backgroundColor=bfdbfe",
    shortManifesto: "Practical reforms and stronger student advocacy.",
    manifesto:
      "I want a student union that is practical, visible, and effective. My focus is on better representation, stronger advocacy for academic resources, and improved accountability in student leadership.",
    votes: 96,
    year: "3rd year",
  },
  {
    id: "3",
    name: "Omar Sanneh",
    position: "Vice President",
    department: "Business Administration",
    faculty: "School of Business and Public Administration",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Omar&backgroundColor=c0aede",
    shortManifesto: "Bridging the gap between students and administration.",
    manifesto:
      "My vision is to create meaningful dialogue between students and the university administration. I will establish regular town halls, create feedback mechanisms, and ensure student concerns are addressed promptly. My business background equips me to manage student union finances effectively and bring entrepreneurship opportunities to campus.",
    votes: 621,
    year: "4th year",
  },
  {
    id: "4",
    name: "Isatou Bah",
    position: "Vice President",
    department: "Education",
    faculty: "School of Education",
    party: "Alliance",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Isatou&backgroundColor=ffd5dc",
    shortManifesto:
      "Empowering students through mentorship and academic support.",
    manifesto:
      "Education is my passion, and I want to extend that passion to serve every student. I plan to launch peer mentorship programs, study groups, and academic workshops. I will work to improve classroom facilities, push for more practical learning opportunities, and ensure that no student is left behind regardless of their background.",
    votes: 589,
    year: "3rd year",
  },
  {
    id: "13",
    name: "Mustapha Colley",
    position: "Vice President",
    department: "Development Studies",
    faculty: "School of Arts and Sciences",
    party: "Coalition",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Mustapha&backgroundColor=c7d2fe",
    shortManifesto: "A stronger bridge between students and administration.",
    manifesto:
      "My priority is to improve student-administration engagement by setting up structured consultation channels, clearer follow-up systems, and faster response mechanisms for student concerns.",
    votes: 301,
    year: "2nd year",
  },
  {
    id: "14",
    name: "Teneng Jatta",
    position: "Vice President",
    department: "Nursing",
    faculty: "School of Medicine and Allied Health Sciences",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Teneng&backgroundColor=fbcfe8",
    shortManifesto: "Inclusive leadership with a focus on student welfare.",
    manifesto:
      "I want to make student welfare central to campus leadership. My plan includes improving communication, supporting student initiatives, and ensuring underrepresented voices are part of every major discussion.",
    votes: 88,
    year: "2nd year",
  },
  {
    id: "5",
    name: "Lamin Touray",
    position: "Secretary General",
    department: "Mass Communication",
    faculty: "School of Journalism and Digital Media",
    party: "Coalition",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Lamin&backgroundColor=b6e3f4",
    shortManifesto: "Keeping students informed and engaged at every step.",
    manifesto:
      "Communication is the backbone of any organization. As Secretary General, I will ensure transparency in all student union activities through regular newsletters, social media updates, and an open-door policy. My experience in mass communication will help bridge information gaps and keep every student connected to campus life.",
    votes: 445,
    year: "4th year",
  },
  {
    id: "6",
    name: "Mariama Drammeh",
    position: "Secretary General",
    department: "Political Science",
    faculty: "School of Arts and Sciences",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Mariama&backgroundColor=ffd5dc",
    shortManifesto:
      "Organized, accountable, and dedicated to student governance.",
    manifesto:
      "I bring organizational excellence and a commitment to accountability. My goals include digitizing student union records, creating an accessible archive of meeting minutes, and implementing project tracking for all union initiatives. I believe in governance that is open, efficient, and truly serves the student body.",
    votes: 398,
    year: "3rd year",
  },
  {
    id: "15",
    name: "Fanta Jarju",
    position: "Secretary General",
    department: "English",
    faculty: "School of Arts and Sciences",
    party: "Alliance",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Fanta&backgroundColor=bae6fd",
    shortManifesto: "Better records, clearer updates, stronger communication.",
    manifesto:
      "I will focus on keeping union records more accessible, improving follow-up on decisions, and ensuring students receive clear updates on activities and outcomes throughout the year.",
    votes: 276,
    year: "2nd year",
  },
  {
    id: "16",
    name: "Abdoulie Ceesay",
    position: "Secretary General",
    department: "History",
    faculty: "School of Arts and Sciences",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Abdoulie&backgroundColor=fde68a",
    shortManifesto: "Organized governance built around student trust.",
    manifesto:
      "My focus is transparency, structure, and responsiveness. I want to make student governance easier to follow through accessible meeting notes, action tracking, and timely communication.",
    votes: 74,
    year: "3rd year",
  },
  {
    id: "7",
    name: "Ebrima Njie",
    position: "Finance Minister",
    department: "Accounting & Finance",
    faculty: "School of Business and Public Administration",
    party: "Alliance",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Ebrima&backgroundColor=b6e3f4",
    shortManifesto: "Transparent finances and smart budgeting for students.",
    manifesto:
      "Every dalasi of student funds matters. As Finance Minister, I will implement a transparent budgeting system with quarterly financial reports accessible to all students. I plan to establish an emergency student fund, negotiate better deals for student activities, and ensure every expenditure serves the student body's best interests.",
    votes: 512,
    year: "4th year",
  },
  {
    id: "8",
    name: "Awa Manneh",
    position: "Finance Minister",
    department: "Economics",
    faculty: "School of Business and Public Administration",
    party: "Coalition",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Awa&backgroundColor=ffd5dc",
    shortManifesto:
      "Fiscally responsible leadership with a heart for students.",
    manifesto:
      "I combine economic theory with practical financial management. My plan includes creating micro-grant programs for student projects, establishing partnerships for student discounts, and implementing a zero-waste budget policy. I will ensure that student funds are invested in initiatives that create lasting impact on campus life.",
    votes: 478,
    year: "3rd year",
  },
  {
    id: "17",
    name: "Haddy Bojang",
    position: "Finance Minister",
    department: "Banking & Finance",
    faculty: "School of Business and Public Administration",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Haddy&backgroundColor=bbf7d0",
    shortManifesto: "Responsible budgeting with practical student benefits.",
    manifesto:
      "I want student finances to be transparent and useful. My plans include clear reporting, student-centered budgeting, and stronger financial oversight for all union projects.",
    votes: 199,
    year: "2nd year",
  },
  {
    id: "18",
    name: "Muhammed Darboe",
    position: "Finance Minister",
    department: "Accounting",
    faculty: "School of Business and Public Administration",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Muhammed&backgroundColor=dbeafe",
    shortManifesto: "Clear budgets, clean books, stronger accountability.",
    manifesto:
      "I am running to improve financial accountability and make every student contribution count. I will promote better budgeting discipline and ensure transparent expenditure tracking.",
    votes: 81,
    year: "3rd year",
  },
  {
    id: "9",
    name: "Modou Sarr",
    position: "Information & Communications Minister",
    department: "Journalism",
    faculty: "School of Journalism and Digital Media",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Modou&backgroundColor=b6e3f4",
    shortManifesto: "Amplifying student voices across all platforms.",
    manifesto:
      "As Information & Communications Minister, I will revolutionize how the student union communicates. From professional social media management to campus radio shows, I'll ensure every student stays informed and engaged. I plan to launch a student podcast, create a campus magazine, and build partnerships with media organizations for student internships.",
    votes: 367,
    year: "4th year",
  },
  {
    id: "10",
    name: "Kaddy Jammeh",
    position: "Information & Communications Minister",
    department: "Marketing",
    faculty: "School of Business and Public Administration",
    party: "Alliance",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Kaddy&backgroundColor=ffd5dc",
    shortManifesto: "Creative branding and community building for our union.",
    manifesto:
      "I believe in the power of strong branding and community. My vision includes rebranding the student union with a fresh identity, organizing flagship events that unite the campus, and leveraging digital marketing to increase student engagement. I will create campaigns that celebrate student achievements and foster school pride.",
    votes: 334,
    year: "3rd year",
  },
  {
    id: "19",
    name: "Nabou Secka",
    position: "Information & Communications Minister",
    department: "Mass Communication",
    faculty: "School of Journalism and Digital Media",
    party: "Coalition",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Nabou&backgroundColor=c7d2fe",
    shortManifesto: "Clearer messaging and stronger campus visibility.",
    manifesto:
      "My goal is to modernize how the union communicates through better campaigns, cleaner branding, and more reliable updates across student channels.",
    votes: 250,
    year: "2nd year",
  },
  {
    id: "20",
    name: "Yusupha Sanyang",
    position: "Information & Communications Minister",
    department: "Information Systems",
    faculty: "School of Information communication and Technology",
    party: "Independent",
    photo:
      "https://api.dicebear.com/9.x/avataaars/svg?seed=Yusupha&backgroundColor=fca5a5",
    shortManifesto: "Creative outreach backed by digital engagement.",
    manifesto:
      "I want to make student communication more engaging, consistent, and useful. My plan is to combine creative outreach with digital tools that make updates easier to find and share.",
    votes: 58,
    year: "3rd year",
  },
];

export const announcements: Announcement[] = [
  {
    id: "1",
    title: "Voting Opens Tomorrow!",
    body: "Online voting will be available from 8:00 AM to 6:00 PM. Make sure to have your student ID ready. Voting booths are also set up at the Main Hall and Library.",
    date: "2026-03-11",
    type: "urgent",
  },
  {
    id: "2",
    title: "Candidate Debate Highlights",
    body: "Thank you to all who attended the presidential debate. Key topics included campus infrastructure, digital services, and student welfare. Watch the full recording on the student union YouTube channel.",
    date: "2026-03-10",
    type: "info",
  },
  {
    id: "3",
    title: "Preliminary Results — President",
    body: "Preliminary results for the presidential race are now available. Final results will be announced after verification by the electoral committee. Check the Results tab for live updates.",
    date: "2026-03-12",
    type: "result",
  },
  {
    id: "4",
    title: "Electoral Committee Statement",
    body: "The Electoral Committee confirms that all candidates have met the eligibility requirements. The election process will follow the Student Union Constitution guidelines. Any complaints should be submitted in writing to the Dean of Students office.",
    date: "2026-03-09",
    type: "info",
  },
  {
    id: "5",
    title: "Extended Voting Hours",
    body: "Due to high turnout, voting hours have been extended by one hour. Polls will now close at 7:00 PM instead of 6:00 PM. All students currently in the queue will be allowed to vote.",
    date: "2026-03-12",
    type: "urgent",
  },
];
