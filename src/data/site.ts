const careerStart = { year: 2021, month: 0 } // January 2021

/** Years.months since Jan 2021, e.g. "5.11" — rolls to "6.00" in Jan 2027. */
function tenure() {
  const now = new Date()
  const months = Math.max(
    0,
    (now.getFullYear() - careerStart.year) * 12 + now.getMonth() - careerStart.month,
  )
  return `${Math.floor(months / 12)}.${String(months % 12).padStart(2, "0")}`
}

export const profile = {
  name: "Sham Karthik S",
  role: "Senior AI/ML Engineer",
  location: "Chennai, India",
  relocation: "Open to relocation worldwide — EU, UK, Canada, Singapore",
  email: "shamkarthik88@gmail.com",
  phone: "",
  resume: "/ShamkarthikS.pdf",
  github: "https://github.com/shamkarthik",
  linkedin: "https://linkedin.com/in/sham-karthik-s",
  medium: "https://medium.com/@shamkarthik88",
  summary:
    "I build AI that runs on the device — computer vision, on-device language models, and the apps that carry them. 5+ years from silicon to screen, for products that cannot wait on a network.",
  metrics: [
    { value: tenure(), label: "years" },
    { value: "9", label: "projects" },
    { value: "3", label: "platforms" },
  ],
}

export const navSections = [
  { id: "story", label: "Story" },
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
]
