import type { Chapter } from "../domain/types";

export interface StarterChapter {
  subject: "Biology" | "Physics" | "Chemistry";
  title: string;
  weightage: "High" | "Medium" | "Low";
  difficulty: "Easy" | "Medium" | "Hard";
  unit: string;
  topics: string;
}

export const CUET_SYLLABUS_YEAR = 2026;

export const CUET_WEIGHTAGE_SOURCE =
  "NTA CUET UG Class 12 NCERT syllabus; past-paper weightage & difficulty trends (PhysicsWallah, AfterBoards, Toprankers, Careers360, CUETGurukul)";

export const CUET_PCB_CHAPTERS: StarterChapter[] = [
  // Biology (Code 304) — 13 Rationalized Class 12 NCERT Chapters
  {
    subject: "Biology",
    unit: "Unit VI: Reproduction",
    title: "Sexual Reproduction in Flowering Plants",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Microsporangium & megasporangium, pollination, double fertilization, endosperm/embryo development, apomixis & polyembryony.",
  },
  {
    subject: "Biology",
    unit: "Unit VI: Reproduction",
    title: "Human Reproduction",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Male & female reproductive systems, gametogenesis, menstrual cycle, fertilization, implantation, placenta & parturition.",
  },
  {
    subject: "Biology",
    unit: "Unit VI: Reproduction",
    title: "Reproductive Health",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Contraceptive methods, MTP, amniocentesis, STIs, and infertility treatments (IVF, ZIFT, GIFT).",
  },
  {
    subject: "Biology",
    unit: "Unit VII: Genetics and Evolution",
    title: "Principles of Inheritance and Variation",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Mendelian laws, incomplete/co-dominance, pleiotropy, linkage & crossing over, sex determination, pedigree & genetic disorders.",
  },
  {
    subject: "Biology",
    unit: "Unit VII: Genetics and Evolution",
    title: "Molecular Basis of Inheritance",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "DNA/RNA structure, replication, transcription, genetic code, translation, Lac operon, Human Genome Project & DNA fingerprinting.",
  },
  {
    subject: "Biology",
    unit: "Unit VII: Genetics and Evolution",
    title: "Evolution",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Origin of life, evidences for evolution, adaptive radiation, Darwinian selection & Hardy-Weinberg principle.",
  },
  {
    subject: "Biology",
    unit: "Unit VIII: Biology and Human Welfare",
    title: "Human Health and Diseases",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Common infectious diseases, innate & acquired immunity, vaccines, allergies, AIDS, cancer & drug/alcohol abuse.",
  },
  {
    subject: "Biology",
    unit: "Unit VIII: Biology and Human Welfare",
    title: "Microbes in Human Welfare",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Microbes in household & industrial products, sewage treatment, biogas production, biocontrol agents & biofertilizers.",
  },
  {
    subject: "Biology",
    unit: "Unit IX: Biotechnology and Its Applications",
    title: "Biotechnology: Principles and Processes",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Restriction enzymes, cloning vectors, competent host, PCR, recombinant DNA isolation & bioreactor downstream processing.",
  },
  {
    subject: "Biology",
    unit: "Unit IX: Biotechnology and Its Applications",
    title: "Biotechnology and Its Applications",
    weightage: "High",
    difficulty: "Easy",
    topics:
      "Bt cotton, RNA interference, genetically engineered insulin, gene therapy, molecular diagnosis (PCR, ELISA) & biopiracy.",
  },
  {
    subject: "Biology",
    unit: "Unit X: Ecology and Environment",
    title: "Organisms and Populations",
    weightage: "High",
    difficulty: "Easy",
    topics:
      "Population attributes, age pyramids, exponential/logistic growth models & population interactions (mutualism, predation, parasitism).",
  },
  {
    subject: "Biology",
    unit: "Unit X: Ecology and Environment",
    title: "Ecosystem",
    weightage: "High",
    difficulty: "Easy",
    topics:
      "Productivity, decomposition, energy flow (10% law), ecological pyramids & trophic levels.",
  },
  {
    subject: "Biology",
    unit: "Unit X: Ecology and Environment",
    title: "Biodiversity and Conservation",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Levels & patterns of biodiversity, species-area relationship, causes of biodiversity loss, in-situ & ex-situ conservation.",
  },

  // Physics (Code 322) — 14 Class 12 NCERT Chapters across 9 Units
  {
    subject: "Physics",
    unit: "Unit I: Electrostatics",
    title: "Electric Charges and Fields",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Coulomb's law, superposition, electric field lines, dipole torque, electric flux & Gauss's law applications.",
  },
  {
    subject: "Physics",
    unit: "Unit I: Electrostatics",
    title: "Electrostatic Potential and Capacitance",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Potential due to charge/dipole, equipotential surfaces, potential energy, dielectrics, series/parallel capacitors & stored energy.",
  },
  {
    subject: "Physics",
    unit: "Unit II: Current Electricity",
    title: "Current Electricity",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Drift velocity, Ohm's law, resistivity, cell EMF & internal resistance, Kirchhoff's laws, Wheatstone bridge & metre bridge.",
  },
  {
    subject: "Physics",
    unit: "Unit III: Magnetic Effects of Current and Magnetism",
    title: "Moving Charges and Magnetism",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Biot-Savart law, Ampere's circuital law, Lorentz force, force between parallel currents, torque on loop & moving coil galvanometer.",
  },
  {
    subject: "Physics",
    unit: "Unit III: Magnetic Effects of Current and Magnetism",
    title: "Magnetism and Matter",
    weightage: "Low",
    difficulty: "Easy",
    topics:
      "Bar magnet as equivalent solenoid, axial/equatorial field, Earth's magnetism & para-, dia-, ferromagnetic substances.",
  },
  {
    subject: "Physics",
    unit: "Unit IV: Electromagnetic Induction and Alternating Currents",
    title: "Electromagnetic Induction",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Magnetic flux, Faraday's laws, Lenz's law, motional EMF, eddy currents, self and mutual induction.",
  },
  {
    subject: "Physics",
    unit: "Unit IV: Electromagnetic Induction and Alternating Currents",
    title: "Alternating Current",
    weightage: "Medium",
    difficulty: "Hard",
    topics:
      "Peak & RMS AC, reactance/impedance, series LCR resonance, power factor, AC generator & transformer.",
  },
  {
    subject: "Physics",
    unit: "Unit V: Electromagnetic Waves",
    title: "Electromagnetic Waves",
    weightage: "Low",
    difficulty: "Easy",
    topics:
      "Displacement current, transverse nature of EM waves & electromagnetic spectrum (radio to gamma rays) with uses.",
  },
  {
    subject: "Physics",
    unit: "Unit VI: Optics",
    title: "Ray Optics and Optical Instruments",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Spherical mirrors, refraction, total internal reflection, lens maker's formula, prism refraction, microscopes & telescopes.",
  },
  {
    subject: "Physics",
    unit: "Unit VI: Optics",
    title: "Wave Optics",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Huygens' principle, Young's double-slit interference & fringe width, single-slit diffraction, Brewster's law & polarization.",
  },
  {
    subject: "Physics",
    unit: "Unit VII: Dual Nature of Radiation and Matter",
    title: "Dual Nature of Radiation and Matter",
    weightage: "High",
    difficulty: "Easy",
    topics:
      "Photoelectric effect, Einstein's photoelectric equation, threshold frequency, stopping potential & de Broglie wavelength.",
  },
  {
    subject: "Physics",
    unit: "Unit VIII: Atoms and Nuclei",
    title: "Atoms",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Rutherford alpha-scattering, Bohr model radii/velocities/energy levels & hydrogen line spectrum.",
  },
  {
    subject: "Physics",
    unit: "Unit VIII: Atoms and Nuclei",
    title: "Nuclei",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Nuclear size & force, mass-energy equivalence, mass defect, binding energy curve, nuclear fission & fusion.",
  },
  {
    subject: "Physics",
    unit: "Unit IX: Electronic Devices",
    title: "Semiconductor Electronics: Materials, Devices and Simple Circuits",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Energy bands, intrinsic/extrinsic (p & n) semiconductors, p-n junction diode I-V curves, rectifiers, LED/photodiode & logic gates.",
  },

  // Chemistry (Code 306) — 10 Rationalized Class 12 NCERT Units
  {
    subject: "Chemistry",
    unit: "Unit I: Physical Chemistry",
    title: "Solutions",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Concentration terms, Henry's law, Raoult's law, ideal/non-ideal solutions, colligative properties & van't Hoff factor.",
  },
  {
    subject: "Chemistry",
    unit: "Unit II: Physical Chemistry",
    title: "Electrochemistry",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Galvanic cells, Nernst equation, Gibbs free energy relation, molar conductivity, Kohlrausch's law, Faraday's laws & batteries.",
  },
  {
    subject: "Chemistry",
    unit: "Unit III: Physical Chemistry",
    title: "Chemical Kinetics",
    weightage: "High",
    difficulty: "Medium",
    topics:
      "Rate law, order & molecularity, zero & first-order integrated equations and half-life, collision theory & Arrhenius equation.",
  },
  {
    subject: "Chemistry",
    unit: "Unit IV: Inorganic Chemistry",
    title: "d- and f-Block Elements",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "3d transition metal trends (oxidation states, color, magnetic moment), K2Cr2O7/KMnO4 properties & lanthanoid contraction.",
  },
  {
    subject: "Chemistry",
    unit: "Unit V: Inorganic Chemistry",
    title: "Coordination Compounds",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Werner's theory, IUPAC nomenclature, isomerism, Valence Bond Theory (VBT) & Crystal Field Theory (CFT).",
  },
  {
    subject: "Chemistry",
    unit: "Unit VI: Organic Chemistry",
    title: "Haloalkanes and Haloarenes",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "C-X bond nature, SN1 vs SN2 stereochemistry & reactivity, Saytzeff elimination, Wurtz-Fittig & polyhalogen environmental effects.",
  },
  {
    subject: "Chemistry",
    unit: "Unit VII: Organic Chemistry",
    title: "Alcohols, Phenols and Ethers",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Acidity of alcohols vs phenols, dehydration mechanism, Reimer-Tiemann & Kolbe reactions, and Williamson ether synthesis.",
  },
  {
    subject: "Chemistry",
    unit: "Unit VIII: Organic Chemistry",
    title: "Aldehydes, Ketones and Carboxylic Acids",
    weightage: "High",
    difficulty: "Hard",
    topics:
      "Nucleophilic addition, Aldol & Cannizzaro reactions, Tollens'/Fehling's tests, Clemmensen/Wolff-Kishner & carboxylic acidity.",
  },
  {
    subject: "Chemistry",
    unit: "Unit IX: Organic Chemistry",
    title: "Amines",
    weightage: "Medium",
    difficulty: "Medium",
    topics:
      "Basicity in gas vs aqueous phase, Gabriel phthalimide & Hoffmann bromamide reactions, Hinsberg/carbylamine tests & diazonium salts.",
  },
  {
    subject: "Chemistry",
    unit: "Unit X: Organic Chemistry",
    title: "Biomolecules",
    weightage: "Medium",
    difficulty: "Easy",
    topics:
      "Monosaccharides/disaccharides/polysaccharides, amino acids & protein structures, enzymes, vitamins & DNA/RNA.",
  },
];

export function buildChapterRecord(
  subjectId: string,
  item: StarterChapter,
): Omit<
  Chapter,
  "id" | "workspace_id" | "version" | "created_by" | "updated_by" | "updated_at"
> {
  return {
    subject_id: subjectId,
    title: item.title,
    status: "Not started",
    difficulty: item.difficulty,
    confidence: 1,
    weightage: item.weightage,
    weightage_kind: "estimate",
    weightage_source: CUET_WEIGHTAGE_SOURCE,
    weightage_year: CUET_SYLLABUS_YEAR,
    notes: `${item.unit} · Key topics: ${item.topics} (Difficulty & weightage are study-guide estimates; edit anytime.)`,
    last_revised: null,
    next_review: null,
  };
}
