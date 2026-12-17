/* Bon d'examens paracliniques — application partagée.
 * Mode lu sur <body data-mode="cs|chu">. Données : CAT, PRESETS (catalogue.js), LOGO (logos.js), REGIONS (regions.js, CS seulement).
 * Tout fonctionne hors ligne, sans serveur : ouvrir le fichier .html suffit. */
(() => {
'use strict';

const MODE = document.body.dataset.mode === 'chu' ? 'chu' : 'cs';
const CS = MODE === 'cs';
const RG = typeof REGIONS !== 'undefined' ? REGIONS : [];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = s => s.split(/[^a-z0-9]+/).filter(Boolean);

/* ---------- storage (best effort: survives private mode / blocked storage) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('demexam.' + MODE + '.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('demexam.' + MODE + '.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('demexam.' + MODE + '.' + k); } catch (e) {} },
};

/* ---------- aliases: what clinicians actually type ---------- */
const ALIAS = {
  'Numération formule sanguine': 'nfs hemogramme',
  'Taux de prothrombine/INR': 'tp inr',
  'Temps de céphaline avec activateur': 'tca',
  'Vitesse de sédimentation': 'vs',
  'CRProtéine': 'crp',
  'CRProtéine us': 'crp',
  'Glycémie à jeûn': 'gaj glycemie',
  'Glycémie pp': 'gpp postprandiale',
  'HbA1c': 'hba1c hemoglobine glyquee',
  'Clairance de créatinine/MDRD': 'dfg',
  'Créatinine': 'creatininemie',
  'Urée': 'azotemie',
  'Acide urique': 'uricemie',
  'TRANSAMINASES O (TGO=ASAT)': 'asat sgot',
  'TRANSAMINASES P (TGP=ALAT)': 'alat sgpt',
  'PAL': 'phosphatases alcalines',
  'GGT': 'gamma gt',
  'Bilirubine totale': 'bili',
  'Bilirubine conjuguée': 'bili',
  'Cholestérol LDLc': 'ldl',
  'Cholestérol HDL': 'hdl',
  'Triglycérides': 'tg',
  'Sodium': 'na natremie',
  'Potassium': 'k kaliemie',
  'Chlorures': 'cl chloremie',
  'Calcium': 'ca calcemie',
  'Phosphore': 'phosphoremie',
  'Magnésium': 'mg magnesemie',
  'TSH us': 'tsh',
  'T4 libre': 'ft4 t4l',
  'T3 libre': 'ft3 t3l',
  'Ferritine': 'ferritinemie',
  'Fer sérique': 'sideremie',
  '25 OH-Vitamine D': 'vitd',
  'Parathormone intacte': 'pth',
  'Procalcitonine': 'pct',
  'Troponine T Hypersensible': 'tropo troponine',
  'Pro BNP': 'ntprobnp',
  'B HCG quantitatif': 'bhcg hcg',
  'Test de Grossesse Urinaire': 'tdg bhcg grossesse',
  'Examen Cytobactériologique des Urines': 'ecbu',
  'Examen cyto-bactériologique de LCR': 'pl ponction lombaire',
  'Ag HBs': 'hbs vhb',
  'Ac anti HCV': 'hcv vhc',
  'Serologie VIH (1/2)': 'vih hiv',
  'Anti Streptolysine O (ASLO)': 'aslo',
  'GROUPAGE ABO RH1': 'groupage groupe sanguin gs abo rhesus',
  'Frottis sanguin + Goutte épaisse + TDR': 'paludisme palu ge tdr',
  'Examen des selles KOP 1': 'kop eps parasitologie',
  'Examen des selles KOP*3': 'kop eps',
  'Recherche de BK sur crachats 3 jours de suite': 'bk tuberculose',
  'Genexpert sur crachats': 'genexpert xpert tuberculose',
  'Electrophorèse des Protéines sériques': 'epp',
  'D-Dimères': 'ddimeres dimeres',
  'Anticorps anti Nucléaires AAN (IF)': 'aan ana',
  'Facteurs Rhumatoïdes (ELISA)': 'fr',
  'Anticorps anti peptides citrullinés cyclisés CCP': 'acpa ccp',
  'MicroAlbuminurie/Créatininurie (ACR)': 'acr microalbuminurie',
  'Protéinurie/Créatininurie Urinaire': 'rpc proteinurie',
  'TOXOPLASMOSE (IgG)': 'toxo',
  'TOXOPLASMOSE (IgM)': 'toxo',
  'Ac anti virus de la Rubéole IgG': 'rubeole',
  'Ac anti virus de la Rubéole IgM': 'rubeole',
  'TPHA qualitatif': 'tpha syphilis',
  'VDRL qualitatif': 'vdrl syphilis',
  'Spermocytogramme': 'spermogramme',
};

/* ---------- data model ---------- */
const ITEMS = [];   // {id, c, g, label, ci, gi, ...search keys}
CAT.forEach((c, ci) => c.g.forEach((g, gi) => g.i.forEach((label, ii) => ITEMS.push({ id: `${ci}.${gi}.${ii}`, c: c.c, g: g.n, label, ci, gi }))));
const BYID = Object.fromEntries(ITEMS.map(x => [x.id, x]));
ITEMS.forEach(x => {
  x.ln = norm(x.label);
  x.aw = words(norm(ALIAS[x.label] || ''));
  x.lw = words(x.ln);
  x.gk = norm(x.g); x.gw = words(x.gk);
  x.ck = norm(x.c);
});
const findItem = (g, l) => ITEMS.find(x => x.g === g && x.label === l);
const resolve = pairs => pairs.map(([g, l]) => findItem(g, l)).filter(Boolean).map(x => x.id);

/* Centre de santé: common primary-care exams shown first, plus CS-specific bilans */
const PADLIST = resolve([
  ['BILAN HEMATOLOGIE', 'Numération formule sanguine'], ['Protéines Plasmatiques', 'CRProtéine'], ['BILAN HEMATOLOGIE', 'Vitesse de sédimentation'],
  ['Glycémies', 'Glycémie à jeûn'], ['Glycémies', 'Glycémie pp'], ['Glycémies', 'HbA1c'],
  ['Urée', 'Urée'], ['Créatinine', 'Créatinine'], ['Bilan Rénal', 'Acide urique'], ['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'],
  ['Bilan Hépatique', 'TRANSAMINASES O (TGO=ASAT)'], ['Bilan Hépatique', 'TRANSAMINASES P (TGP=ALAT)'],
  ['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol LDLc'],
  ['Thyroïde', 'TSH us'], ['Anémie', 'Ferritine'], ['Protéines Urinaires', 'MicroAlbuminurie/Créatininurie (ACR)'],
  ['BACTÉRIOLOGIE', 'Examen Cytobactériologique des Urines'], ['Test de grossesse urinaire qualitatif', 'Test de Grossesse Urinaire'], ['Marqueurs Tumoraux 1', 'B HCG quantitatif'],
  ['TRANSFUSION', 'GROUPAGE ABO RH1'], ["Sérologie de l'Hépatite B", 'Ag HBs'], ["Sérologie de l'Hépatite C", 'Ac anti HCV'], ['Sérologie du VIH 1+2', 'Serologie VIH (1/2)'],
  ['Sérologie Syphilitique (sang)', 'TPHA qualitatif'], ['Sérologie Syphilitique (sang)', 'VDRL qualitatif'],
  ['Sérologie Toxoplasmose', 'TOXOPLASMOSE (IgG)'], ['Sérologie de la Rubéole', 'Ac anti virus de la Rubéole IgG'],
  ['Anti Streptolysine O (ASLO) qualitatif', 'Anti Streptolysine O (ASLO)'], ['Examen des selles', 'Examen des selles KOP 1'],
  ['BACTÉRIOLOGIE', 'Recherche de BK sur crachats 3 jours de suite'], ['BACTÉRIOLOGIE', 'Genexpert sur crachats'],
  ['Recherche Paludisme', 'Frottis sanguin + Goutte épaisse + TDR'],
]);
const COMMON = CS ? PADLIST : [];
const RAI = "TESTE DE COMBS INDIRECT / RECHERCHE D'ANTICORPS ANTI-ERYTHROCYTAIRES (DEPISTAGE) RAE/RAI";
const CS_PRESETS = [
  { name: 'Bilan prénatal (1ʳᵉ consultation)', items: [
    ['TRANSFUSION', 'GROUPAGE ABO RH1'], ['RAE', RAI], ['BILAN HEMATOLOGIE', 'Numération formule sanguine'], ['Glycémies', 'Glycémie à jeûn'],
    ['Sérologie Toxoplasmose', 'TOXOPLASMOSE (IgG)'], ['Sérologie Toxoplasmose', 'TOXOPLASMOSE (IgM)'], ['Sérologie de la Rubéole', 'Ac anti virus de la Rubéole IgG'],
    ['Sérologie Syphilitique (sang)', 'TPHA qualitatif'], ['Sérologie Syphilitique (sang)', 'VDRL qualitatif'], ["Sérologie de l'Hépatite B", 'Ag HBs'],
    ['Sérologie du VIH 1+2', 'Serologie VIH (1/2)'], ['BACTÉRIOLOGIE', 'Examen Cytobactériologique des Urines']] },
  { name: 'Bilan prénatal (2ᵉ consultation)', items: [] },     // replaced by the RECO entry below (keeps its place in the list)
  { name: 'Suivi HTA', items: [
    ['Créatinine', 'Créatinine'], ['Bilan Rénal', 'Clairance de créatinine/MDRD'], ['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'], ['Glycémies', 'Glycémie à jeûn'],
    ['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol LDLc'],
    ['Bilan Rénal', 'Acide urique'], ['Protéines Urinaires', 'Protéinurie/Créatininurie Urinaire']] },
  { name: 'Recherche de tuberculose', items: [['BACTÉRIOLOGIE', 'Recherche de BK sur crachats 3 jours de suite'], ['BACTÉRIOLOGIE', 'Genexpert sur crachats']] },
];
/* prénatal 1st consultation (national protocol), reused by CPN2 when the woman comes for the first time later in pregnancy */
const CPN1 = [['TRANSFUSION', 'GROUPAGE ABO RH1'], ['BILAN HEMATOLOGIE', 'Numération formule sanguine'], ['Glycémies', 'Glycémie à jeûn'],
  ['Sérologie de la Rubéole', 'Ac anti virus de la Rubéole IgG'], ['Sérologie Toxoplasmose', 'TOXOPLASMOSE (IgG)'], ['Sérologie Toxoplasmose', 'TOXOPLASMOSE (IgM)'],
  ['Sérologie Syphilitique (sang)', 'VDRL qualitatif'], ['Sérologie Syphilitique (sang)', 'TPHA qualitatif'], ['Protéines Urinaires', 'Protéinurie Urinaire']];
/* age check-ups (Sahha "bilan de santé par âge", secondary source, see docs/sources/sahha-bilan-sante.md): lab parts only, the rest goes to "Autres examens" */
const SAHHA = 'https://sahha.ma/bilan-sante';
const NFS_ = [['BILAN HEMATOLOGIE', 'Numération formule sanguine']], GAJ = [['Glycémies', 'Glycémie à jeûn']], A1C = [['Glycémies', 'HbA1c']];
const LIPID = [['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol LDLc']];
const IONO = [['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'], ['Ionogramme', 'Chlorures'], ['Ionogramme', 'Bicarbonate']];
const REIN = [['Créatinine', 'Créatinine'], ['Bilan Rénal', 'Clairance de créatinine/MDRD']];
const FOIE = [['Bilan Hépatique', 'TRANSAMINASES O (TGO=ASAT)'], ['Bilan Hépatique', 'TRANSAMINASES P (TGP=ALAT)'], ['Bilan Hépatique', 'GGT']];
const TSH = [['Thyroïde', 'TSH us']], PSA = [['Marqueurs Tumoraux 1', 'PSA total']], SANGSELLES = [['Examen des selles', 'Recherche de sang dans les selles']];
const IST = [['Sérologie du VIH 1+2', 'Serologie VIH (1/2)'], ["Sérologie de l'Hépatite B", 'Ag HBs'], ["Sérologie de l'Hépatite C", 'Ac anti HCV'],
  ['Sérologie Syphilitique (sang)', 'TPHA qualitatif'], ['Sérologie Syphilitique (sang)', 'VDRL qualitatif']];
const AGE_NOTE = ' Hors biologie (consultations, dentaire, vaccins, auto-examen) : voir la fiche Sahha. Source secondaire : les programmes nationaux priment.';
/* Recommendation-based bilans (source: RecoMédicales, or a Moroccan national protocol when `ref` is set). They replace the generic catalogue preset of the same topic.
 * items = always · opt = depends on the patient (asked when applying) · autres = non-lab exams → "Autres examens" · rc = clinical note */
const RECO = [
  { name: 'Grossesse : CPN1 (avant 12–15 SA)', replaces: 'Bilan prénatal (1ʳᵉ consultation)',
    ref: 'Protocole national, arrêté n° 2519-05 (suivi de la grossesse)',
    note: "4 consultations prénatales (CPN1 avant la fin du 3ᵉ mois, CPN2 24–28 SA, CPN3 32–34 SA, CPN4 36–38 SA ; l'OMS en recommande 8). CPN1 : confirmer la grossesse (examen clinique, test urinaire, échographie). Échographies : 3 au minimum (12, 22 et 32 SA). Hémoglobinémie → NFS ; albuminurie → protéinurie.",
    items: CPN1,
    opt: [
      { show: 'Sérologie VIH (systématique, après consentement)', on: true, items: [['Sérologie du VIH 1+2', 'Serologie VIH (1/2)']] },
      { when: 'Rh négatif', show: 'RAI (agglutinines irrégulières)', items: [['RAE', RAI]] },
      { when: "signes d'infection urinaire", show: 'ECBU', items: [['BACTÉRIOLOGIE', 'Examen Cytobactériologique des Urines']] },
    ],
    autres: [{ text: 'Échographie obstétricale du 1er trimestre', on: true }],
    rc: 'Grossesse, CPN1' },
  { name: 'Grossesse : CPN2 (24–28 SA)', replaces: 'Bilan prénatal (2ᵉ consultation)',
    ref: 'Protocole national, arrêté n° 2519-05 (suivi de la grossesse)',
    note: "CPN2 : échographie, NFS, glycémie, Ag HBs. CPN3 (32–34 SA) : examens de 2ᵉ intention selon l'état de la femme. CPN4 (36–38 SA) : échographie, scano-pelvimétrie si nécessité médicale. Première venue après la CPN1 : demander aussi tous les bilans des consultations précédentes.",
    items: [['BILAN HEMATOLOGIE', 'Numération formule sanguine'], ['Glycémies', 'Glycémie à jeûn'], ["Sérologie de l'Hépatite B", 'Ag HBs']],
    opt: [
      { when: 'première consultation prénatale à ce terme', show: 'bilan de la CPN1 (groupage, rubéole, toxoplasmose, VDRL-TPHA, protéinurie, VIH)',
        items: [...CPN1, ['Sérologie du VIH 1+2', 'Serologie VIH (1/2)']] },
      { when: 'Rh négatif', show: 'RAI (agglutinines irrégulières)', items: [['RAE', RAI]] },
      { when: 'nécessité médicale', show: 'bilan de coagulation (TP, TCA)', items: [['Temps de Quick / Taux de prothrombine / INR', 'Taux de prothrombine/INR'], ['Temps de Quick / Taux de prothrombine / INR', 'Temps de céphaline avec activateur']] },
    ],
    autres: [{ text: 'Échographie obstétricale', on: true }],
    rc: 'Grossesse, CPN2' },
  { name: 'Tuberculose : diagnostic', replaces: 'Recherche de tuberculose',
    ref: 'Programme national de lutte antituberculeuse (guide de prise en charge 2020, PSN TB 2024-2030)',
    note: "Signes évocateurs persistant plus de 15 jours : toux sèche ou productive, fièvre, sueurs nocturnes, altération de l'état général (amaigrissement, asthénie, anorexie). Xpert MTB/RIF = test de première intention (tuberculose pulmonaire et neuro-méningée) ; il détecte aussi la résistance à la rifampicine.",
    items: [['BACTÉRIOLOGIE', 'Genexpert sur crachats']],
    opt: [{ when: 'suivi du traitement ou Xpert indisponible', show: 'BK sur crachats (3 jours)', items: [['BACTÉRIOLOGIE', 'Recherche de BK sur crachats 3 jours de suite']] }],
    autres: [{ text: 'Radiographie thoracique de face', on: true }],
    rc: 'Suspicion de tuberculose' },
  { name: 'Diabète type 2 : bilan annuel', replaces: 'Suivi du diabète',
    src: 'https://recomedicales.fr/recommandations/diabete-type-2/',
    note: 'HbA1c tous les 3 à 6 mois · bilan lipidique à jeun · FIB-4 avec ASAT, ALAT, plaquettes (NFS) et âge · DFG par CKD-EPI.',
    items: [['Glycémies', 'HbA1c'],
      ['Bilan Lipidique', 'Cholestérol LDLc'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'],
      ['Bilan Hépatique', 'TRANSAMINASES O (TGO=ASAT)'], ['Bilan Hépatique', 'TRANSAMINASES P (TGP=ALAT)'], ['Bilan Hépatique', 'GGT'], ['Bilan Hépatique', 'PAL'],
      ['Temps de Quick / Taux de prothrombine / INR', 'Taux de prothrombine/INR'], ['BILAN HEMATOLOGIE', 'Numération formule sanguine'],
      ['Créatinine', 'Créatinine'], ['Bilan Rénal', 'Clairance de créatinine/MDRD'], ['Protéines Urinaires', 'MicroAlbuminurie/Créatininurie (ACR)']],
    opt: [
      { when: 'HTA', show: 'ionogramme sanguin', items: [['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'], ['Ionogramme', 'Chlorures'], ['Ionogramme', 'Bicarbonate']] },
      { when: 'obésité, HTA, dyslipidémie, maladie rénale, coronaropathie, femme ou bas niveau socio-économique', show: '(NT-pro)BNP', items: [['Cœur', 'Pro BNP']] },
    ],
    autres: [{ text: 'ECG', on: true }, { text: "Fond d'œil (tous les 2 ans si bien contrôlé)", on: true }],
    rc: 'Diabète de type 2, bilan annuel' },
  { name: 'HTA : bilan initial', replaces: 'Suivi HTA',
    src: 'https://recomedicales.fr/recommandations/hypertension-arterielle/',
    note: "Rénine / aldostérone : le matin, prélevé assis, sans restriction sodée (suggestion Endocrine Society 2025, considérer ESC 2024). Dépistage des complications : ionogramme, créatinine + DFG CKD-EPI, RAC, ECG. Risque CV modéré mésestimé (hérédité, maladie inflammatoire, antécédents gravidiques, VIH, Asie du Sud-Est…) : avis spécialisé (coroscanner, score CAC > 100 Agatston ; dopplers artériels).",
    items: [['BILAN HEMATOLOGIE', 'Numération formule sanguine'], ['Glycémies', 'Glycémie à jeûn'],
      ['Bilan Lipidique', 'Cholestérol LDLc'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'],
      ['Bilan Ph – Ca – Mg', 'Calcium'], ['Thyroïde', 'TSH us'],
      ['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'], ['Ionogramme', 'Chlorures'], ['Ionogramme', 'Bicarbonate'],
      ['Créatinine', 'Créatinine'], ['Bilan Rénal', 'Clairance de créatinine/MDRD'], ['Protéines Urinaires', 'MicroAlbuminurie/Créatininurie (ACR)']],
    autres: [{ text: 'Rénine, aldostérone, rapport aldostérone/rénine (le matin, prélevé assis, sans restriction sodée)', on: true },
      { text: 'ECG 12 dérivations', on: true }],
    opt: [
      { when: 'anomalie ECG, signes ou symptômes de cardiopathie', show: 'échocardiographie', text: 'Échocardiographie transthoracique (ETT)' },
      { when: "atteinte rénale ou suspicion d'HTA secondaire", show: 'échodoppler des artères rénales', text: 'Échodoppler des artères rénales' },
      { when: "risque cardiovasculaire modéré mésestimé ou avec facteurs surajoutés", show: 'avis spécialisé', text: 'Avis spécialisé : coroscanner (score calcique) et/ou dopplers artériels' },
      { show: "Recherche d'AOMI", text: "Recherche d'AOMI" },
      { show: "Fond d'œil", text: "Fond d'œil" },
      { when: "déclin cognitif, antécédent familial d'hémorragie cérébrale à l'âge moyen ou de démence précoce", show: 'IRM cérébrale', text: 'IRM cérébrale' },
    ],
    rc: 'HTA, bilan initial' },
  { name: 'Dyslipidémie : bilan', replaces: 'Bilan lipidique',
    src: 'https://recomedicales.fr/recommandations/hypercholesterolemie-familiale/',
    note: "EAL sans jeûne (ESC 2021) ; 2 dosages espacés de 1 à 12 semaines. Jeûne privilégié si syndrome métabolique, diabète, hypertriglycéridémie. LDL > 2 g/L : évoquer une hypercholestérolémie familiale et adresser au spécialiste. LDL ≥ 1,9 g/L chez les 2 parents : doser le LDL chez les enfants (PNDS HFHo).",
    items: [['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol LDLc']],
    opt: [
      { show: 'Glycémie à jeun', items: [['Glycémies', 'Glycémie à jeûn']] },
      { when: 'recherche d\'hyperlipidémie secondaire', show: 'TSH, PAL, bilirubine, créatinine, RAC', on: true,
        items: [['Thyroïde', 'TSH us'], ['Bilan Hépatique', 'PAL'], ['Bilan Hépatique', 'Bilirubine totale'], ['Créatinine', 'Créatinine'], ['Protéines Urinaires', 'MicroAlbuminurie/Créatininurie (ACR)']] },
      { when: 'pré-thérapeutique', show: 'ALAT, CPK', on: true, items: [['Bilan Hépatique', 'TRANSAMINASES P (TGP=ALAT)'], ['Enzymes', 'CK']] },
      { when: 'syndrome métabolique, diabète ou hypertriglycéridémie', show: 'prélèvement à jeun', text: 'Bilan lipidique à jeun (12 h)' },
      { when: 'risque cardiovasculaire élevé', show: 'consultation de cardiologie', text: 'Consultation de cardiologie' },
      { when: 'LDL > 2 g/L', show: 'avis spécialisé (hypercholestérolémie familiale ?)', text: 'Avis spécialisé : suspicion d\'hypercholestérolémie familiale' },
    ],
    rc: 'Dyslipidémie' },
  { name: 'Diabète type 1 : suivi',
    src: 'https://recomedicales.fr/recommandations/diabete-type-1/',
    note: "HbA1c tous les 3 à 12 mois. Créatininémie + RAC annuels. Bilan lipidique selon les antécédents et comorbidités. ASAT, ALAT, TSH, vitamine B12 et maladie cœliaque : initialement, puis personnalisé. Maladie cœliaque : Ac anti-transglutaminase IgA + IgA totales (un déficit en IgA fausse le test).",
    items: [['Glycémies', 'HbA1c'], ['Créatinine', 'Créatinine'], ['Protéines Urinaires', 'MicroAlbuminurie/Créatininurie (ACR)']],
    opt: [
      { when: 'antécédents ou comorbidités', show: 'bilan lipidique', items: [['Bilan Lipidique', 'Cholestérol total'], ['Bilan Lipidique', 'Triglycérides'], ['Bilan Lipidique', 'Cholestérol HDL'], ['Bilan Lipidique', 'Cholestérol LDLc']] },
      { when: 'IEC / ARA2 ou diurétique', show: 'ionogramme', items: [['Ionogramme', 'Sodium'], ['Ionogramme', 'Potassium'], ['Ionogramme', 'Chlorures'], ['Ionogramme', 'Bicarbonate']] },
      { when: 'bilan initial (puis personnalisé)', show: 'ASAT, ALAT, TSH, vitamine B12, maladie cœliaque (Ac anti-transglutaminase IgA + IgA totales)',
        items: [['Bilan Hépatique', 'TRANSAMINASES O (TGO=ASAT)'], ['Bilan Hépatique', 'TRANSAMINASES P (TGP=ALAT)'], ['Thyroïde', 'TSH us'], ['Anémie', 'Vitamine B 12'],
          ['Annalyses Immunologiques par technique ELISA', 'Anticorps anti-transglutaminase IgA'], ['Immunoglobulines', 'IgA totales']] },
    ],
    rc: 'Diabète de type 1' },
  { name: 'Check-up 18-29 ans', src: SAHHA, by: 'Sahha',
    note: "Jeune adulte. Bilan sanguin de base (NFS, glycémie, cholestérol) tous les 3 à 5 ans. Dépistage IST en début de vie sexuelle puis selon les risques. Frottis tous les 3 ans dès 25 ans." + AGE_NOTE,
    items: [...NFS_, ...GAJ, ['Bilan Lipidique', 'Cholestérol total']],
    opt: [
      { when: 'début de vie sexuelle ou conduite à risque', show: 'dépistage IST (VIH, VHB, VHC, syphilis)', items: IST },
      { when: 'femme de 25 ans ou plus, dernier frottis il y a plus de 3 ans', show: 'frottis cervico-vaginal', text: 'Frottis cervico-vaginal' },
    ],
    rc: 'Check-up systématique (18-29 ans)' },
  { name: 'Check-up 30-39 ans', src: SAHHA, by: 'Sahha',
    note: "Bilan lipidique complet tous les 3 à 5 ans. Glycémie à jeun tous les 3 ans (+ HbA1c si risque). TSH tous les 5 ans. IST : annuel si multipartenaires. Frottis tous les 3 ans." + AGE_NOTE,
    items: [...LIPID, ...GAJ],
    opt: [
      { when: 'facteur de risque de diabète', show: 'HbA1c', items: A1C },
      { when: 'dernière TSH il y a plus de 5 ans', show: 'TSH', on: true, items: TSH },
      { when: 'multipartenaires', show: 'dépistage IST (VIH, VHB, VHC, syphilis)', items: IST },
      { when: 'homme, projet parental', show: 'spermogramme', items: [['SPERMOGRAMME', 'SPERMOGRAMME']] },
      { when: 'femme, dernier frottis il y a plus de 3 ans', show: 'frottis cervico-vaginal', text: 'Frottis cervico-vaginal' },
      { when: 'femme, symptômes ou avant une grossesse', show: 'échographie pelvienne', text: 'Échographie pelvienne' },
    ],
    rc: 'Check-up systématique (30-39 ans)' },
  { name: 'Check-up 40-49 ans', src: SAHHA, by: 'Sahha',
    note: "ECG dès 40 ans puis tous les 2 à 3 ans. Lipides, créatinine + DFG, ASAT/ALAT/GGT tous les 2 à 3 ans ; glycémie + HbA1c tous les 2 ans. Sang occulte dans les selles tous les 2 ans dès 45 ans. Mammographie tous les 2 ans dès 45-50 ans. PSA seulement si antécédents familiaux (décision partagée)." + AGE_NOTE,
    items: [...LIPID, ...GAJ, ...A1C, ...REIN, ...FOIE],
    autres: [{ text: 'ECG de repos', on: true }],
    opt: [
      { when: '45 ans ou plus', show: 'recherche de sang dans les selles', items: SANGSELLES },
      { when: 'homme de 45-50 ans avec antécédents familiaux', show: 'PSA (+ toucher rectal)', items: PSA },
      { when: 'femme de 45-50 ans ou plus', show: 'mammographie de dépistage', text: 'Mammographie bilatérale de dépistage' },
      { when: 'femme, dernier frottis il y a plus de 3 ans', show: 'frottis cervico-vaginal', text: 'Frottis cervico-vaginal' },
      { show: "fond d'œil", text: "Fond d'œil" },
    ],
    rc: 'Check-up systématique (40-49 ans)' },
  { name: 'Check-up 50-59 ans', src: SAHHA, by: 'Sahha',
    note: "Bilan sanguin complet (NFS, ionogramme, glycémie, lipides, rein, foie) 1 fois par an. ECG tous les 2 ans. TSH tous les 3 à 5 ans. Coloscopie à 50 ans puis tous les 5 à 10 ans, ou sang occulte tous les 2 ans. PSA tous les 1 à 2 ans selon le risque (décision partagée). FSH/LH/œstradiol seulement si utile : le diagnostic de ménopause après 45 ans est clinique." + AGE_NOTE,
    items: [...NFS_, ...IONO, ...GAJ, ...LIPID, ...REIN, ...FOIE],
    autres: [{ text: 'ECG', on: true }],
    opt: [
      { when: 'dernière TSH il y a plus de 3 à 5 ans', show: 'TSH', items: TSH },
      { when: 'pas de coloscopie de dépistage', show: 'recherche de sang dans les selles', items: SANGSELLES },
      { when: 'homme, selon le risque', show: 'PSA', items: PSA },
      { when: 'femme, ménopause', show: 'FSH, LH, œstradiol', items: [['Fertilité', 'FSH'], ['Fertilité', 'LH'], ['Fertilité', '17 B Oestradiol']] },
      { show: 'coloscopie de dépistage', text: 'Coloscopie de dépistage' },
      { when: 'femme', show: 'mammographie bilatérale', text: 'Mammographie bilatérale' },
      { when: 'femme, dernier frottis il y a plus de 3 ans', show: 'frottis cervico-vaginal', text: 'Frottis cervico-vaginal' },
      { when: 'femme de 55 ans ou plus', show: 'densitométrie osseuse', text: 'Densitométrie osseuse' },
      { when: 'fumeur', show: 'spirométrie', text: 'Spirométrie (EFR)' },
    ],
    rc: 'Check-up systématique (50-59 ans)' },
  { name: 'Check-up 60-74 ans', src: SAHHA, by: 'Sahha',
    note: "Bilan sanguin complet 1 à 2 fois par an (Sahha ne le détaille pas : mêmes examens qu'à 50-59 ans). ECG + échocardiographie chaque année. Coloscopie tous les 10 ans jusqu'à 75 ans. Mammographie tous les 2 ans jusqu'à 74 ans. Densitométrie tous les 2 à 3 ans. PSA annuel jusqu'à 70 ans (décision partagée)." + AGE_NOTE,
    items: [...NFS_, ...IONO, ...GAJ, ...LIPID, ...REIN, ...FOIE],
    autres: [{ text: 'ECG', on: true }, { text: 'Échocardiographie transthoracique (ETT)', on: true }],
    opt: [
      { when: 'homme de moins de 70 ans', show: 'PSA', items: PSA },
      { when: 'dernière coloscopie il y a plus de 10 ans', show: 'coloscopie', text: 'Coloscopie' },
      { when: 'femme', show: 'mammographie', text: 'Mammographie bilatérale' },
      { show: 'densitométrie osseuse', text: 'Densitométrie osseuse' },
      { show: 'audiométrie', text: 'Audiométrie' },
    ],
    rc: 'Check-up systématique (60-74 ans)' },
  { name: 'Check-up 75 ans et +', src: SAHHA, by: 'Sahha',
    note: "Bilan sanguin + fonction rénale tous les 6 mois (doses des médicaments, polypharmacie). Évaluation gériatrique, cognitive et nutritionnelle (MNA) : cliniques. Densitométrie tous les 2 ans si antécédent de fracture." + AGE_NOTE,
    items: [...NFS_, ...IONO, ...GAJ, ...REIN],
    opt: [{ when: 'antécédent de fracture', show: 'densitométrie osseuse', text: 'Densitométrie osseuse' }],
    rc: 'Check-up systématique (75 ans et plus)' },
];
const order = CS ? ['Diabète type 2 : bilan annuel', 'Dyslipidémie : bilan', 'Bilan thyroïdien', 'Bilan d\'anémie', 'Bilan inflammatoire / infectieux', 'Sérologies virales (VHB, VHC, VIH, syphilis)', 'Bilan rénal', 'Bilan hépatique complet'] : [];
const BASE = PRESETS.map(p => RECO.find(r => r.replaces === p.name) || p).sort((a, b) => {
  const ia = order.indexOf(a.name), ib = order.indexOf(b.name);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});
const CSP = CS_PRESETS.map(p => RECO.find(r => r.replaces === p.name) || p);
const PLIST = CS ? [CSP[0], CSP[1], CSP[2], BASE[0], ...CSP.slice(3), ...BASE.slice(1)] : [...BASE];
RECO.forEach(r => { if (!PLIST.includes(r)) PLIST.push(r); });
const ALLP = PLIST
  .map(p => ({ ...p, ids: resolve(p.items), opt: (p.opt || []).map(o => ({ ...o, ids: resolve(o.items || []) })) }));
/* popularity prior: exams that appear in bilans / the common list win ties (glyc → Glycémie à jeûn, not Glycosurie) */
const POP = {};
ALLP.forEach(p => p.ids.forEach(i => { POP[i] = (POP[i] || 0) + 3; }));
COMMON.forEach(i => { POP[i] = (POP[i] || 0) + 8; });
const myPresets = () => store.get('presets', []).map(p => ({ name: p.name, ids: (p.ids || []).filter(i => BYID[i]), mine: true }));
const allPresets = () => [...ALLP, ...myPresets()];

/* ---------- state ---------- */
const sel = new Set();          // insertion order = order of addition
const undo = [];
let usage = store.get('usage', {});
let rows = [];                  // current navigable rows in the list
let cur = -1;                   // cursor index in rows

const snapshot = () => { undo.push([...sel]); if (undo.length > 60) undo.shift(); };
function setSel(ids, msg) { snapshot(); ids.forEach(i => sel.add(i)); refresh(); if (msg) toast(msg); }
function toggle(id) {
  snapshot();
  if (sel.has(id)) { sel.delete(id); toast('Retiré : ' + BYID[id].label); }
  else { sel.add(id); usage[id] = (usage[id] || 0) + 1; store.set('usage', usage); toast('Ajouté : ' + BYID[id].label); }
  refresh();
}
function undoLast() {
  if (!undo.length) { toast('Rien à annuler'); return; }
  const prev = undo.pop(); sel.clear(); prev.forEach(i => sel.add(i)); refresh(); toast('Annulé');
}

/* ---------- markup ---------- */
const RC_CHIPS = CS ? ['Grossesse', 'Diabète', 'HTA', 'Fièvre', 'Bilan systématique', 'Contrôle', 'Sous AVK', 'Insuffisance rénale']
  : ["Bilan d'entrée", 'Préopératoire', 'Fièvre', 'Contrôle', 'Diabète', 'HTA', 'Sous anticoagulant'];
const VILLES = typeof TERR === 'undefined' ? [] : TERR.flatMap(([r, desig, vs]) => vs.map(ville => ({ ville, desig, r, n: norm(ville) })))
  .sort((a, b) => a.ville.localeCompare(b.ville, 'fr'));
const FIELDS = CS ? ['p_nom', 'p_age', 'p_sexe', 'p_cin', 'p_rc'] : ['p_nom', 'p_age', 'p_sexe', 'p_ip', 'p_lit', 'p_heure', 'p_rc'];
const other = CS ? { href: 'chu.html', name: 'CHU / hôpital' } : { href: 'centre-de-sante.html', name: 'Centre de santé' };
document.querySelector('.app').innerHTML = `
<header class="top">
  <div class="brand"><b>Bon d'examens paracliniques</b><span>${CS ? 'Centre de santé' : 'CHU / hôpital'} · <a href="${other.href}" title="Changer de mode">${other.name}</a> · <a href="index.html">Accueil</a></span></div>
  <div class="search">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="q" type="search" placeholder="Examen ou bilan… (nfs, crp, ecbu, prénatal)" autocomplete="off" spellcheck="false" aria-label="Rechercher un examen">
    <span class="hint"><kbd>/</kbd> <kbd>Ctrl K</kbd></span>
  </div>
  <div class="views" id="views" role="tablist" title="Affichage (M)">
    <button type="button" data-v="simple" title="Simple : examens courants à cocher">Simple</button>
    <button type="button" data-v="assist" title="Assisté : bilans types guidés">Assisté</button>
    <button type="button" data-v="full" title="Complet : tout le catalogue">Complet</button>
  </div>
  <div class="tools">
    <button class="btn quiet" id="bSet" title="En-tête de la feuille ( , )">⚙ <span class="lbl">En-tête</span></button>
    <button class="btn quiet" id="bHelp" title="Raccourcis clavier ( ? )">⌨ <span class="lbl">Raccourcis</span></button>
  </div>
</header>
<div class="main">
  <nav class="side" aria-label="Bilans et catégories">
    <h3>Bilans types</h3>
    <div id="presets"></div>
    <button class="btn quiet save" id="bPad" title="Imprimer un bon vierge à cocher à la main (V)">🖨 Bon vierge à cocher <kbd>V</kbd></button>
    <button class="btn quiet save" id="bSave" title="Enregistrer la sélection comme bilan (B)">＋ Enregistrer la sélection <kbd>B</kbd></button>
    <h3>Catégories</h3>
    <div id="catnav"></div>
  </nav>
  <section class="cat" id="cat" aria-live="polite"></section>
  <aside class="order">
    <div class="handnote"><b>Patient :</b> nom, âge, CIN, renseignements cliniques et URGENT se remplissent <b>à la main</b> sur le bon imprimé. <a id="hnFull">Saisir au clavier</a></div>
    <div class="patblk">
    <h3>Patient</h3>
    <div class="grid g3">
      <div class="f"><label for="p_nom">Nom et prénom <kbd>N</kbd></label><input type="text" id="p_nom" autocomplete="off"></div>
      <div class="f"><label for="p_age">Âge</label><input type="text" id="p_age" autocomplete="off"></div>
      <div class="f"><label for="p_sexe">Sexe</label><input type="text" id="p_sexe" maxlength="1" placeholder="M/F" autocomplete="off" style="text-transform:uppercase;text-align:center"></div>
    </div>
    ${CS ? `<div class="grid">
      <div class="f"><label for="p_cin">N° CIN</label><input type="text" id="p_cin" autocomplete="off" style="text-transform:uppercase"></div>
      <div class="f"><label for="p_date">Date <kbd>D</kbd></label><input type="date" id="p_date"></div>
    </div>` : `<div class="grid">
      <div class="f"><label for="p_ip">N° dossier / IP</label><input type="text" id="p_ip" autocomplete="off"></div>
      <div class="f"><label for="p_lit">Lit / chambre</label><input type="text" id="p_lit" autocomplete="off"></div>
    </div><div class="grid">
      <div class="f"><label for="p_date">Date <kbd>D</kbd></label><input type="date" id="p_date"></div>
      <div class="f"><label for="p_heure">Heure de prélèvement</label><input type="text" id="p_heure" placeholder="hh:mm" autocomplete="off"></div>
    </div>`}
    <div class="f"><label for="p_rc">Renseignements cliniques / diagnostic évoqué <kbd>R</kbd></label><textarea id="p_rc" rows="2" placeholder="Ex. Grossesse 12 SA, fièvre depuis 3 jours…"></textarea>
      <div class="chips" id="rcChips">${RC_CHIPS.map(c => `<button type="button" tabindex="-1" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    <label class="urg" id="urgL"><input type="checkbox" id="p_urg"> URGENT <kbd>U</kbd></label>
    </div>
    <div id="cfgNotice"></div>
    <h3>Examens demandés <span class="count z" id="cnt">0</span></h3>
    <div class="sel" id="sel"></div>
    <div class="f" style="margin-top:10px"><label for="p_autres">Autres examens (imagerie, ECG, anapath…) <kbd>A</kbd></label><textarea id="p_autres" rows="2" placeholder="Ex. Radiographie thoracique de face, échographie abdominale…"></textarea></div>
    <div class="actions">
      <button class="btn pri" id="bPrint" title="Imprimer (Ctrl+Entrée ou Ctrl+P)">Imprimer <span class="k">Ctrl ↵</span></button>
      <button class="btn fmt" id="bFmt" title="Format du papier : A5 ou A4 (F)">A5</button>
      <button class="btn" id="bCopy" title="Copier le texte (C)">Copier</button>
      <button class="btn" id="bNew" title="Nouvelle demande (X)">Nouveau</button>
    </div>
  </aside>
</div>
<footer class="bar" id="bar"></footer>`;

document.body.insertAdjacentHTML('beforeend', `
<dialog id="dSet"><form method="dialog">
  <div class="dh"><b>En-tête de la feuille imprimée</b><button class="btn quiet" value="x" aria-label="Fermer">✕</button></div>
  <div class="db">
    ${CS ? `<div class="f"><label for="s_ville">Ville du centre de santé</label><input type="text" id="s_ville" list="villes" autocomplete="off" placeholder="Tapez la ville… (ex. El Kelaâ des Sraghna)">
      <datalist id="villes">${VILLES.map(v => `<option value="${esc(v.ville)}">${esc(v.desig)}</option>`).join('')}</datalist>
      <div class="vhint" id="villeHint"></div></div>
    <details class="manual" id="manual"><summary>Région et délégation : vérifier ou saisir à la main</summary>
      <div class="f"><label for="s_region">Région</label><select id="s_region">${RG.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="s_deleg">Délégation (préfecture / province)</label><input type="text" id="s_deleg" placeholder="Délégation du Ministère de la Santé et de la Protection Sociale à la Province de …"></div>
    </details>` : ''}
    <div class="f"><label for="s_etab">${CS ? 'Centre de santé' : 'Établissement'}</label><input type="text" id="s_etab" placeholder="${CS ? 'Centre de santé …' : 'CHU Mohammed VI – Marrakech'}"></div>
    ${CS ? '' : '<div class="f"><label for="s_svc">Service</label><input type="text" id="s_svc" placeholder="Service de …"></div>'}
    <div class="f"><label for="s_lieu">Fait à (lieu)</label><input type="text" id="s_lieu" placeholder="vide = pointillés"></div>
    <div class="f"><label for="s_extra">Page 2</label><select id="s_extra">
      <option value="on">Ajouter un bon vierge en page 2 (2 pages par impression)</option>
      <option value="blank">Ajouter une page 2 vide (feuille blanche)</option>
      <option value="off">Imprimer seulement le bon du patient (1 page)</option></select></div>
    <div class="f"><label for="s_prev">Avant d'imprimer</label><select id="s_prev">
      <option value="on">Montrer l'aperçu des pages (recommandé)</option>
      <option value="off">Imprimer directement</option></select></div>
    <div class="f"><label for="s_paper">Format d'impression par défaut</label><select id="s_paper">
      <option value="a5">A5 (148 × 210 mm) : demi-feuille, recommandé</option>
      <option value="a4">A4 (210 × 297 mm)</option></select></div>
    <div class="f"><label>Logo MSPS (noir et blanc)</label><div class="logopick" id="logoPick">
      <button type="button" data-l="embleme" title="1 · Emblème seul"><img src="${LOGO.embleme}" alt=""><span>1 · Emblème</span></button>
      <button type="button" data-l="msps_v" title="2 · Vertical trilingue"><img src="${LOGO.msps_v}" alt=""><span>2 · Vertical</span></button>
      <button type="button" data-l="msps" title="3 · Horizontal trilingue"><img src="${LOGO.msps}" alt=""><span>3 · Horizontal</span></button>
    </div></div>
    <div class="f"><label for="s_logo">Ou un autre en-tête</label><select id="s_logo">
      <option value="embleme">1 · Emblème MSPS + texte (N&amp;B)</option>
      <option value="msps_v">2 · Logo MSPS vertical + texte (N&amp;B)</option>
      <option value="msps">3 · Logo MSPS horizontal + texte (N&amp;B)</option>
      ${CS ? '<option value="regional">Bandeau Direction Régionale avec armoiries (N&amp;B)</option>' : ''}
      <option value="bandeau">Bandeau trilingue MSPS (N&amp;B)</option>
      <option value="none">Aucun logo (texte seul)</option></select></div>
  </div>
  <div class="df">Mémorisé sur ce poste. <button class="btn pri" value="ok">OK <span class="k">↵</span></button></div>
</form></dialog>
<dialog id="dPre" class="dpre"><form method="dialog">
  <div class="dh"><b></b><button class="btn quiet" value="x" aria-label="Fermer">✕</button></div>
  <div class="db" id="dPreBody"></div>
  <div class="df"><span><kbd>1</kbd>… cocher / décocher · <kbd>Échap</kbd> annuler</span><button class="btn pri" value="ok">Ajouter <span class="k">↵</span></button></div>
</form></dialog>
<dialog id="dPrev" class="dprev"><form method="dialog">
  <div class="dh"><b id="pvTitle">Aperçu</b><span class="pvmsg" id="pvMsg"></span><button class="btn quiet" value="x" aria-label="Fermer">✕</button></div>
  <div class="pvb" id="pvBody"><div id="pvZoom"></div></div>
  <div class="df"><span>Pour un PDF : choisissez « Enregistrer au format PDF » comme imprimante.</span>
    <button class="btn" value="x">Modifier <span class="k">Échap</span></button>
    <button class="btn" type="button" id="pvFmt">A4 <span class="k">F</span></button>
    <button class="btn pri" value="ok">Imprimer <span class="k">↵</span></button></div>
</form></dialog>
<dialog id="dHelp"><form method="dialog">
  <div class="dh"><b>Raccourcis clavier</b><button class="btn quiet" value="x" aria-label="Fermer">✕</button></div>
  <div class="db"><div class="keys">
    <h4>Partout</h4>
    <span><kbd>/</kbd> ou <kbd>Ctrl K</kbd></span><span>Rechercher un examen ou un bilan</span>
    <span><kbd>Ctrl ↵</kbd> ou <kbd>Ctrl P</kbd></span><span>Aperçu des pages, puis <kbd>↵</kbd> pour imprimer (A5 par défaut ; A4 automatiquement si la liste est trop longue)</span>
    <span><kbd>M</kbd></span><span>Changer d'affichage : Simple (examens courants) → Assisté (bilans types) → Complet</span>
    <span><kbd>Ctrl ⇧ ↵</kbd></span><span>Imprimer une fois dans l'autre format (A4 ↔ A5)</span>
    <span><kbd>Alt 1</kbd>…<kbd>Alt 9</kbd></span><span>Ajouter le bilan type n°1…9</span>
    <span><kbd>Ctrl Z</kbd></span><span>Annuler le dernier ajout / retrait</span>
    <span><kbd>Échap</kbd></span><span>Effacer la recherche, puis quitter le champ</span>
    <h4>Dans l'aperçu</h4>
    <span><kbd>↵</kbd> · <kbd>F</kbd> · <kbd>Échap</kbd></span><span>Imprimer · Basculer A5 / A4 · Revenir pour modifier</span>
    <h4>Dans la recherche</h4>
    <span><kbd>↑</kbd> <kbd>↓</kbd></span><span>Se déplacer dans les résultats</span>
    <span><kbd>↵</kbd></span><span>Cocher / décocher et vider la recherche</span>
    <span><kbd>⇧ ↵</kbd></span><span>Cocher et garder la recherche (ajouts multiples)</span>
    <span><kbd>⌫</kbd> (recherche vide)</span><span>Retirer le dernier examen ajouté</span>
    <span>Aucun résultat + <kbd>↵</kbd></span><span>Ajouter le texte dans « Autres examens »</span>
    <h4>Dans la fiche patient</h4>
    <span><kbd>↵</kbd></span><span>Champ suivant (Nom → Âge → Sexe → … → recherche)</span>
    <span><kbd>M</kbd> / <kbd>F</kbd></span><span>Sexe (H est converti en M)</span>
    <h4>Hors d'un champ</h4>
    <span><kbd>N</kbd> <kbd>R</kbd> <kbd>A</kbd> <kbd>D</kbd></span><span>Aller à Nom · Renseignements · Autres examens · Date</span>
    <span><kbd>1</kbd>…<kbd>9</kbd></span><span>Ajouter le bilan type n°1…9</span>
    <span><kbd>U</kbd> · <kbd>F</kbd></span><span>Basculer URGENT · Basculer le format A5 / A4</span>
    <span><kbd>P</kbd> · <kbd>C</kbd> · <kbd>X</kbd></span><span>Imprimer · Copier le texte · Nouvelle demande</span>
    <span><kbd>B</kbd></span><span>Enregistrer la sélection comme bilan personnel</span>
    <span><kbd>V</kbd></span><span>Imprimer un bon vierge à cocher (examens courants, ou votre sélection si elle n'est pas vide)</span>
    <span><kbd>,</kbd> · <kbd>?</kbd></span><span>En-tête de la feuille · Cette aide</span>
  </div></div>
  <div class="df"><button class="btn pri" value="ok">Fermer <span class="k">Échap</span></button></div>
</form></dialog>
<div id="sheet"></div>
<div class="toast" id="toast" role="status"></div>`);

/* ---------- search ---------- */
function score(x, terms) {
  let s = 0;
  for (const t of terms) {
    if (x.aw.includes(t)) s += 100;
    else if (x.ln.startsWith(t)) s += 60;
    else if (x.lw.some(w => w.startsWith(t)) || x.aw.some(w => w.startsWith(t))) s += 40;
    else if (x.ln.includes(t)) s += 20;
    else if (x.gw.some(w => w.startsWith(t))) s += 12;
    else if (x.gk.includes(t) || x.ck.includes(t)) s += 5;
    else return 0;
  }
  return s + Math.min(POP[x.id] || 0, 15) + Math.min(usage[x.id] || 0, 25) * 0.8 - x.label.length / 200;
}
function hl(s, terms) {
  if (!terms.length) return esc(s);
  const n = norm(s);
  if (n.length !== s.length) return esc(s);
  const m = new Array(s.length).fill(false);
  terms.forEach(t => { let i = n.indexOf(t); while (i > -1) { for (let j = i; j < i + t.length; j++) m[j] = true; i = n.indexOf(t, i + 1); } });
  let r = '', open = false;
  for (let i = 0; i < s.length; i++) {
    if (m[i] && !open) { r += '<mark>'; open = true; }
    if (!m[i] && open) { r += '</mark>'; open = false; }
    r += esc(s[i]);
  }
  return open ? r + '</mark>' : r;
}
const qv = () => $('q').value.trim();
const cb = on => `<span class="cb"></span>`;

function render(keepCursor) {
  const q = qv(), terms = words(norm(q)), box = $('cat');
  rows = [];
  let html = '';
  if (!terms.length) {
    /* browse view */
    const item = id => { const x = BYID[id], r = rows.push({ t: 'item', id }) - 1;
      return `<div class="it ${sel.has(id) ? 'on' : ''}" data-r="${r}">${cb()}<span>${esc(x.label)}</span></div>`; };
    if (VIEW === 'simple') html = simpleHTML(item);
    else if (VIEW === 'assist') html = assistHTML();
    else {
    if (COMMON.length) html += `<div class="cblock common" id="c-common"><h2>Examens courants</h2><div class="groups"><div class="grp">${COMMON.map(item).join('')}</div></div></div>`;
    CAT.forEach((c, ci) => {
      html += `<div class="cblock" id="c${ci}"><h2>${esc(c.c)}</h2><div class="groups">` + c.g.map((g, gi) => {
        const ids = g.i.map((_, ii) => `${ci}.${gi}.${ii}`), n = ids.filter(i => sel.has(i)).length;
        return `<div class="grp"><div class="gh" data-g="${ci}.${gi}" title="Tout cocher / décocher"><span class="cb ${n === ids.length ? 'all' : n ? 'part' : ''}"></span>${esc(g.n)}</div>${ids.map(item).join('')}</div>`;
      }).join('') + '</div></div>';
    });
    }
    if (!keepCursor) cur = -1;
  } else {
    /* ranked results */
    const ps = HAND() ? [] : allPresets().map(p => ({ p, n: norm(p.name) })).filter(o => terms.every(t => o.n.includes(t))).slice(0, 4);
    const its = ITEMS.map(x => [x, score(x, terms)]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]);
    const LIM = 80;
    ps.forEach(({ p }) => { const r = rows.push({ t: 'preset', p }) - 1;
      html += `<div class="it" data-r="${r}"><span class="tag">Bilan</span><span class="lb">${hl(p.name, terms)} <span style="color:var(--faint);font-weight:400">· ${p.ids.length} examens</span></span><span class="ret">↵ ajouter</span></div>`; });
    if (ps.length && its.length) html += '<div class="sep"></div>';
    its.slice(0, LIM).forEach(([x]) => { const r = rows.push({ t: 'item', id: x.id }) - 1;
      html += `<div class="it ${sel.has(x.id) ? 'on' : ''}" data-r="${r}">${cb()}<span class="lb">${hl(x.label, terms)}</span><span class="path">${esc(x.c)} › ${esc(x.g)}</span><span class="ret">${sel.has(x.id) ? '↵ retirer' : '↵ ajouter · ⇧↵ continuer'}</span></div>`; });
    if (its.length > LIM) html += `<div class="more">… ${its.length - LIM} autres résultats, précisez la recherche.</div>`;
    const r = rows.push({ t: 'free', text: q }) - 1;
    html += `${rows.length > 1 ? '<div class="sep"></div>' : '<div class="empty">Aucun examen du catalogue ne correspond.</div>'}<div class="it free" data-r="${r}"><span class="tag">Autre</span><span class="lb">Ajouter « ${esc(q)} » aux autres examens</span><span class="ret">↵</span></div>`;
    html = `<div class="res">${html}</div>`;
    if (!keepCursor) cur = 0;
  }
  box.innerHTML = html;
  if (cur >= rows.length) cur = rows.length - 1;
  paintCursor(false);
}
function paintCursor(scroll = true) {
  const box = $('cat');
  box.querySelectorAll('.it.cur').forEach(e => e.classList.remove('cur'));
  if (cur < 0) return;
  const el = box.querySelector(`[data-r="${cur}"]`);
  if (el) { el.classList.add('cur'); if (scroll) el.scrollIntoView({ block: 'nearest' }); }
}
function activate(i, keep) {
  const row = rows[i]; if (!row) return;
  if (row.t === 'item') toggleKeepView(row.id, keep);
  else if (row.t === 'preset') { applyPresetObj(row.p); clearQuery(); }
  else if (row.t === 'free') {
    const a = $('p_autres'); a.value = (a.value.trim() ? a.value.replace(/\s+$/, '') + '\n' : '') + row.text;
    saveDraft(); clearQuery(); toast('Ajouté aux autres examens : ' + row.text);
  }
}
function toggleKeepView(id, keep) {
  const q = qv();
  toggle(id);
  if (q && !keep) clearQuery();
  else render(true);
}
function clearQuery() { $('q').value = ''; render(); }

/* ---------- views: simple (common exams only) · assisted (bilans types, step by step) · full catalogue ---------- */
const VIEWS = ['simple', 'assist', 'full'];
const HAND = () => VIEW === 'simple';      // simple view: exams only, patient data handwritten, no bilans types
let VIEW = VIEWS.includes(store.get('view', '')) ? store.get('view', '') : 'assist';
/* simple list: the centre-de-santé common exams, or (CHU) the exams that appear most in the bilans types */
const SIMPLE = COMMON.length ? COMMON
  : Object.entries(POP).sort((a, b) => b[1] - a[1]).slice(0, 36).map(a => a[0]).sort((a, b) => ITEMS.indexOf(BYID[a]) - ITEMS.indexOf(BYID[b]));
const findHint = `<p class="vfind">Un autre examen ? Tapez <kbd>/</kbd> puis son nom : les ${ITEMS.length} examens du catalogue sont accessibles.</p>`;
function simpleHTML(item) {
  const byC = {}; SIMPLE.forEach(id => (byC[BYID[id].c] ??= []).push(id));
  return `<div class="vhead"><h2>Examens courants</h2><span>Cliquez pour cocher. Le bon se remplit à droite.</span></div>
    <div class="simple">${Object.entries(byC).map(([c, ids]) => `<div class="grp"><div class="gh2">${esc(c.charAt(0) + c.slice(1).toLowerCase())}</div>${ids.map(item).join('')}</div>`).join('')}</div>${findHint}`;
}
function stepsHTML() {
  const st = [[!!val('p_nom'), 'Patient', '<kbd>N</kbd> nom, âge, renseignements'],
    [sel.size > 0 || !!val('p_autres'), 'Bilan type', '<kbd>1</kbd>…<kbd>9</kbd> ou clic sur une carte'],
    [false, 'Aperçu et impression', '<kbd>Ctrl ↵</kbd> ou <kbd>P</kbd>']];
  const next = st.findIndex(x => !x[0]);
  return st.map(([ok, t, h], i) => `<div class="step ${ok ? 'ok' : i === next ? 'now' : ''}"><span class="n">${ok ? '✓' : i + 1}</span><span><b>${t}</b><small>${h}</small></span></div>`).join('');
}
const renderSteps = () => { const e = $('steps'); if (e) e.innerHTML = stepsHTML(); };
function assistHTML() {
  const card = (p, i) => {
    const r = rows.push({ t: 'preset', p }) - 1, lab = id => SHORT[BYID[id].label] || BYID[id].label;
    const n = p.ids.length, nopt = (p.opt || []).length + (p.autres || []).length;
    return `<div class="it card${p.src || p.ref ? ' reco' : ''}" data-r="${r}">${i < 9 ? `<kbd>${i + 1}</kbd>` : '<span class="nk"></span>'}<div>
      <b>${esc(p.name)}</b><small>${n} examen${n > 1 ? 's' : ''}${nopt ? ` + ${nopt} selon le contexte` : ''}${p.src ? ' · ' + (p.by || 'RecoMédicales') : p.ref ? ' · Protocole national' : ''}${p.mine ? ' · personnel' : ''}</small>
      <span class="ex">${esc(p.ids.slice(0, 6).map(lab).join(', '))}${n > 6 ? '…' : ''}</span></div></div>`;
  };
  return `<div class="steps" id="steps">${stepsHTML()}</div>
    <div class="vhead"><h2>Choisissez un bilan type</h2><span>Les bilans guidés (RecoMédicales, protocoles nationaux, check-up par âge) demandent le contexte avant d'ajouter.</span></div>
    <div class="cards">${allPresets().map(card).join('')}</div>${findHint}`;
}
function setView(v, quiet) {
  VIEW = v; store.set('view', v);
  document.body.classList.remove(...VIEWS.map(x => 'v-' + x)); document.body.classList.add('v-' + v);
  document.querySelectorAll('#views [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (qv()) clearQuery(); else render();
  renderSel(); renderBar(); renderFmt();
  $('cat').scrollTop = 0;
  if (!quiet) toast({ simple: 'Affichage simple : examens seulement, patient à la main', assist: 'Affichage assisté : bilans types', full: 'Affichage complet : tout le catalogue' }[v]);
}
const cycleView = () => setView(VIEWS[(VIEWS.indexOf(VIEW) + 1) % VIEWS.length]);

/* ---------- side panels ---------- */
function renderPresets() {
  const list = allPresets();
  $('presets').innerHTML = list.map((p, i) => {
    const title = esc(p.ids.map(id => BYID[id].label).join(', '));
    return `<button class="pr" data-p="${i}" title="${title}">${i < 9 ? `<kbd>${i + 1}</kbd>` : '<span class="nk"></span>'}<span class="nm">${esc(p.name)}</span>${p.mine ? `<span class="del" data-del="${i - ALLP.length}" title="Supprimer ce bilan">✕</span>` : ''}</button>`;
  }).join('');
}
function renderNav() {
  const counts = {}; sel.forEach(id => { const c = BYID[id].ci; counts[c] = (counts[c] || 0) + 1; });
  $('catnav').innerHTML = (COMMON.length ? `<a class="cn" data-c="common"><span>Examens courants</span><span class="n">${COMMON.length}</span></a>` : '') +
    CAT.map((c, ci) => `<a class="cn" data-c="${ci}"><span>${esc(c.c.charAt(0) + c.c.slice(1).toLowerCase())}</span><span class="n ${counts[ci] ? 'on' : ''}">${counts[ci] || ITEMS.filter(x => x.ci === ci).length}</span></a>`).join('');
}
const groupSel = () => { const out = {}; ITEMS.filter(x => sel.has(x.id)).forEach(x => (out[x.c] ??= []).push(x)); return out; };
function renderSel() {
  $('cnt').textContent = sel.size; $('cnt').classList.toggle('z', !sel.size);
  $('sel').innerHTML = sel.size
    ? Object.entries(groupSel()).map(([c, its]) => `<div class="sg">${esc(c)}</div>` + its.map(x => `<div class="si"><span>${esc(x.label)}</span><button data-rm="${x.id}" title="Retirer" aria-label="Retirer ${esc(x.label)}">✕</button></div>`).join('')).join('')
    : HAND() ? `<div class="ph">Cochez les examens à gauche, ou tapez <kbd>/</kbd> puis le nom d'un examen.</div>`
    : `<div class="ph">Tapez <kbd>/</kbd> puis le nom d'un examen, ou choisissez un bilan type (<kbd>Alt 1</kbd>…).</div>`;
}
function renderNotice() {
  const need = !store.get('s_etab', '');
  $('cfgNotice').innerHTML = need ? `<div class="notice">En-tête non configuré. <a id="cfgLink">Renseigner ${CS ? 'la ville et le centre de santé' : "l'établissement"}</a> (<kbd>,</kbd>) — une seule fois sur ce poste.</div>` : '';
  const l = $('cfgLink'); if (l) l.onclick = openSettings;
}
function renderBar() {
  const inSearch = document.activeElement === $('q');
  const S = (k, t) => `<span>${k} ${t}</span>`;
  $('bar').innerHTML = (inSearch
    ? S('<kbd>↑</kbd><kbd>↓</kbd>', 'naviguer') + S('<kbd>↵</kbd>', 'cocher') + S('<kbd>⇧↵</kbd>', 'cocher et continuer') + S('<kbd>⌫</kbd>', 'retirer le dernier') + S('<kbd>Échap</kbd>', 'effacer')
    : HAND() ? S('<kbd>/</kbd>', 'rechercher un examen') + S('<kbd>A</kbd>', 'autres examens') + S('<kbd>Ctrl ↵</kbd>', 'imprimer') + S('<kbd>F</kbd>', 'A5/A4') + S('<kbd>X</kbd>', 'nouveau') + S('<kbd>M</kbd>', 'affichage')
    : S('<kbd>/</kbd>', 'rechercher') + S('<kbd>N</kbd>', 'patient') + S('<kbd>1</kbd>–<kbd>9</kbd>', 'bilans types') + S('<kbd>U</kbd>', 'urgent') + S('<kbd>Ctrl ↵</kbd>', 'imprimer') + S('<kbd>F</kbd>', 'A5/A4') + S('<kbd>X</kbd>', 'nouveau') + S('<kbd>M</kbd>', 'affichage'))
    + `<span class="sp">${S('<kbd>?</kbd>', 'tous les raccourcis')}</span>`;
}
function refresh() { render(true); renderNav(); renderSel(); saveDraft(); renderFmt(); renderSteps(); }

/* ---------- presets ---------- */
function applyPresetObj(p) {
  if ((p.opt && p.opt.length) || (p.autres && p.autres.length)) { openPresetDialog(p); return; }
  const add = p.ids.filter(i => !sel.has(i));
  if (!add.length) { toast(`« ${p.name} » déjà coché`); return; }
  setSel(add, `${p.name} : +${add.length} examen${add.length > 1 ? 's' : ''}`);
}
/* bilan with conditions: small dialog, digits toggle the options, Enter adds, Esc cancels */
let curPreset = null;
function openPresetDialog(p) {
  curPreset = p;
  const lab = id => SHORT[BYID[id].label] || BYID[id].label;
  const boxes = [
    ...(p.autres || []).map((a, i) => ({ k: 'a' + i, on: a.on !== false, html: `${esc(a.text)} <span class="mut">(dans « Autres examens »)</span>` })),
    ...p.opt.map((o, i) => ({ k: 'o' + i, on: !!o.on, html: (o.when ? `Si ${esc(o.when)} → <b>${esc(o.show)}</b>` : `<b>${esc(o.show)}</b>`) + (o.text ? ' <span class="mut">(dans « Autres examens »)</span>' : '') })),
    ...(p.rc ? [{ k: 'rc', on: !val('p_rc'), html: `Renseignements cliniques : « ${esc(p.rc)} »` }] : []),
  ];
  $('dPre').querySelector('.dh b').textContent = p.name;
  $('dPreBody').innerHTML = `${p.note ? `<p class="pnote">${esc(p.note)}${p.src ? ` <a href="${esc(p.src)}" target="_blank" rel="noopener">${esc(p.by || 'RecoMédicales')} ↗</a>` : p.ref ? ` <i>Source : ${esc(p.ref)}.</i>` : ''}</p>` : ''}
    <div class="pbase"><b>Toujours (${p.ids.length}) :</b> ${p.ids.map(lab).map(esc).join(', ')}</div>
    <div class="popts">${boxes.map((b, i) => `<label><input type="checkbox" data-k="${b.k}" ${b.on ? 'checked' : ''}><kbd>${i + 1}</kbd><span>${b.html}</span></label>`).join('')}</div>`;
  $('dPre').showModal();
  const f = $('dPreBody').querySelector('input'); f && f.focus();
}
function confirmPreset() {
  const p = curPreset; if (!p) return;
  const on = k => { const e = $('dPreBody').querySelector(`[data-k="${k}"]`); return e && e.checked; };
  const ids = [...p.ids]; p.opt.forEach((o, i) => { if (on('o' + i)) ids.push(...o.ids); });
  const extra = [...(p.autres || []).filter((x, i) => on('a' + i)).map(x => x.text), ...p.opt.filter((o, i) => o.text && on('o' + i)).map(o => o.text)];
  const add = ids.filter(i => !sel.has(i));
  if (add.length) setSel(add, `${p.name} : +${add.length} examen${add.length > 1 ? 's' : ''}`);
  const a = $('p_autres'); const lines = a.value.split('\n').map(x => x.trim()).filter(Boolean);
  extra.forEach(t => { if (!lines.some(l => norm(l) === norm(t))) lines.push(t); });
  a.value = lines.join('\n');
  if (p.rc && on('rc') && !norm(val('p_rc')).includes(norm(p.rc))) $('p_rc').value = [val('p_rc'), p.rc].filter(Boolean).join(', ');
  curPreset = null; saveDraft(); renderFmt(); syncChips(); refresh();
}
function applyPreset(i) { if (HAND()) return; const p = allPresets()[i]; if (p) applyPresetObj(p); }
function savePreset() {
  if (!sel.size) { toast('Sélection vide : cochez d\'abord des examens'); return; }
  let name = '';
  try { name = prompt('Nom du bilan personnel :', '') || ''; } catch (e) {}
  if (!name.trim()) return;
  const m = store.get('presets', []); m.push({ name: name.trim(), ids: [...sel] }); store.set('presets', m);
  renderPresets(); toast('Bilan « ' + name.trim() + ' » enregistré');
}

/* ---------- draft (restores the current request after an accidental reload) ---------- */
const DRAFT_F = [...new Set([...FIELDS, 'p_date', 'p_autres'])];
function saveDraft() {
  store.set('draft', { sel: [...sel], urg: $('p_urg').checked, f: Object.fromEntries(DRAFT_F.map(id => [id, $(id).value])) });
}
function loadDraft() {
  const d = store.get('draft', null); if (!d) return false;
  (d.sel || []).forEach(i => BYID[i] && sel.add(i));
  Object.entries(d.f || {}).forEach(([id, v]) => { if ($(id) && v) $(id).value = v; });
  $('p_urg').checked = !!d.urg;
  return sel.size > 0 || !!(d.f && d.f.p_nom);
}
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function isDirty() { return sel.size || FIELDS.some(id => $(id).value.trim()) || $('p_autres').value.trim(); }
function newRequest(force) {
  // already printed exactly as is → no confirmation needed
  if (!force && isDirty() && snapNow() !== printedSnap) { let ok = true; try { ok = confirm('Effacer la demande en cours et commencer une nouvelle ?'); } catch (e) {} if (!ok) return; }
  snapshot(); sel.clear();
  [...FIELDS, 'p_autres', 'q'].forEach(id => { $(id).value = ''; });
  $('p_date').value = today(); $('p_urg').checked = false; syncUrg();
  refresh(); renderSel(); store.del('draft'); (HAND() ? q : $('p_nom')).focus(); toast('Nouvelle demande');
}
const syncUrg = () => $('urgL').classList.toggle('on', $('p_urg').checked);

/* ---------- settings ---------- */
if (store.get('logo_v', 0) < 2) { store.set('s_logo', 'msps'); store.set('logo_v', 2); }   // one-time switch to the MSPS logo (user request)
const SETS = ['s_ville', 's_region', 's_deleg', 's_etab', 's_svc', 's_lieu', 's_logo', 's_paper', 's_extra', 's_prev'].filter(id => $(id));
SETS.forEach(id => {
  const v = store.get(id, null);
  if (v !== null) $(id).value = v;
  else if (id === 's_region') $(id).value = '6';             // Marrakech-Safi
  if (id === 's_logo' && !$(id).value) $(id).value = 'msps';
  if (id === 's_paper' && !$(id).value) $(id).value = 'a5';
  if ((id === 's_extra' || id === 's_prev') && !$(id).value) $(id).value = 'on';
  ['change', 'input'].forEach(ev => $(id).addEventListener(ev, () => { store.set(id, $(id).value); renderNotice(); renderFmt(); }));
});
function syncPick() { document.querySelectorAll('#logoPick [data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === $('s_logo').value)); }
$('logoPick').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; $('s_logo').value = b.dataset.l; $('s_logo').dispatchEvent(new Event('change')); });
$('s_logo').addEventListener('change', syncPick); syncPick();
function openSettings() { $('dSet').showModal(); const f = $(CS && !val('s_ville') ? 's_ville' : 's_etab'); f && f.focus(); }

/* city → région + délégation + "Fait à" (CS). Unknown city: open the manual section, nothing is blocked. */
function villeInfo(final) {
  const v = norm($('s_ville').value.trim()), m = VILLES.find(x => x.n === v);   // val() isn't defined yet at startup
  if (!$('villeHint')) return;
  if (!v) { $('villeHint').textContent = ''; return; }
  $('villeHint').innerHTML = m ? `✓ ${esc(m.desig)} · Région ${esc(RG[m.r] ? RG[m.r].name : '')}`
    : '<span class="warn">Ville non trouvée dans la liste : complétez la région et la délégation à la main ci-dessous.</span>';
  if (!m && final) $('manual').open = true;   // only once the user leaves the field
  return m;
}
function applyVille() {
  const m = villeInfo(true); if (!m) return;
  const put = (id, v) => { $(id).value = v; store.set(id, v); };
  put('s_ville', m.ville); put('s_region', String(m.r));
  put('s_deleg', 'Délégation du Ministère de la Santé et de la Protection Sociale à la ' + m.desig);
  put('s_lieu', m.ville);
  renderNotice();
}
if (CS) { $('s_ville').addEventListener('change', applyVille); $('s_ville').addEventListener('input', () => { const m = villeInfo(); if (m) applyVille(); }); villeInfo(); }

/* ---------- output ---------- */
const val = id => $(id) ? $(id).value.trim() : '';
const fdate = d => d ? d.split('-').reverse().join('/') : '';
let PAD = false;   // true while printing a blank checklist sheet ("bon vierge")
/* short names for the hand-ticked checklist only (what clinicians write; the lab reads them as is) */
const SHORT = {
  'Numération formule sanguine': 'NFS', 'CRProtéine': 'CRP', 'Vitesse de sédimentation': 'VS', 'Glycémie à jeûn': 'Glycémie à jeun',
  'Glycémie pp': 'Glycémie post-prandiale', 'TRANSAMINASES O (TGO=ASAT)': 'TGO (ASAT)', 'TRANSAMINASES P (TGP=ALAT)': 'TGP (ALAT)',
  'Cholestérol LDLc': 'Cholestérol LDL', 'TSH us': 'TSH', 'MicroAlbuminurie/Créatininurie (ACR)': 'Microalbuminurie (ACR)',
  'Examen Cytobactériologique des Urines': 'ECBU', 'Test de Grossesse Urinaire': 'Test de grossesse urinaire', 'B HCG quantitatif': 'β-HCG quantitatif',
  'GROUPAGE ABO RH1': 'Groupage ABO Rh', 'Ac anti HCV': 'Ac anti-VHC', 'Serologie VIH (1/2)': 'Sérologie VIH', 'TPHA qualitatif': 'TPHA', 'VDRL qualitatif': 'VDRL',
  'TOXOPLASMOSE (IgG)': 'Toxoplasmose IgG', 'TOXOPLASMOSE (IgM)': 'Toxoplasmose IgM', 'Ac anti virus de la Rubéole IgG': 'Rubéole IgG',
  'Anti Streptolysine O (ASLO)': 'ASLO', 'Examen des selles KOP 1': 'KOP (parasitologie des selles)',
  'Recherche de BK sur crachats 3 jours de suite': 'BK crachats × 3 jours', 'Genexpert sur crachats': 'GeneXpert crachats',
  'Frottis sanguin + Goutte épaisse + TDR': 'Paludisme : GE + TDR',
};
const fmtAge = a => /^\d{1,3}$/.test(a) ? a + ' ans' : a;
let PAD_COMMON = false;   // page 2 blank: always the common-exam checklist, never the patient's selection
function sheetHTML() {
  const v = id => PAD ? '' : HAND() && id !== 'p_autres' ? (id === 'p_date' ? today() : '') : val(id);   // pad / simple view: patient fields left blank for handwriting
  const faitDate = () => { const d = v('p_date'); return d ? '<b>' + fdate(d) + '</b>' : '....../....../..........'; };
  const ids = PAD ? (sel.size && !PAD_COMMON ? [...sel] : PADLIST) : [...sel];
  const byC = {}; ITEMS.filter(x => ids.includes(x.id)).forEach(x => (byC[x.c] ??= []).push(x));
  const logo = $('s_logo').value;
  let head;
  if (logo === 'msps' || logo === 'msps_v' || logo === 'embleme') {   // French admin text left, MSPS logo right (N&B), date under the rule
    const r = RG[+($('s_region') || {}).value] || { name: '' };
    const lines = (CS ? [r.name && 'Direction Régionale ' + r.name, val('s_deleg'), val('s_etab')] : [val('s_etab'), val('s_svc')]).filter(Boolean).map(esc);
    const meta = [v('p_heure') && 'Heure de prélèvement : ' + esc(v('p_heure')), !CS && v('p_ip') && 'N° dossier : <b>' + esc(v('p_ip')) + '</b>'].filter(Boolean);
    const cls = { msps: 'h', msps_v: 'v', embleme: 'e' }[logo];
    lines.unshift('Ministère de la Santé et de la Protection Sociale');
    head = `<div class="sh-head sh-msps"><div class="sh-adm2"><b>Royaume du Maroc</b>${lines.map(l => '<br>' + l).join('')}</div><img class="${cls}" src="${LOGO[logo]}" alt="Ministère de la Santé et de la Protection Sociale"></div>
      ${meta.length ? `<div class="sh-meta sh-date">${meta.join(' · ')}</div>` : ''}`;
  } else if (CS) {
    const r = RG[+$('s_region').value] || RG[0] || { name: '', img: '' };
    const img = logo === 'regional' ? r.img : logo === 'bandeau' ? LOGO.bandeau : logo === 'embleme' ? LOGO.embleme : '';
    const lines = [val('s_deleg'), val('s_etab')].filter(Boolean).map(esc).join('<br>');
    head = (logo === 'embleme' || logo === 'none')
      ? `<div class="sh-head"><div class="adm">${img ? `<img src="${img}" alt="">` : ''}<div><b>Royaume du Maroc</b><br>Ministère de la Santé et de la Protection Sociale<br>Direction Régionale ${esc(r.name)}<br>${lines}</div></div><div class="sh-meta">Date : ${faitDate()}</div></div>`
      : `<div class="sh-banner"><img src="${img}" alt="" class="${logo === 'regional' ? 'reg' : ''}"><div class="svc">${lines}</div></div><div class="sh-meta" style="margin-top:4px">Date : ${faitDate()}</div>`;
  } else if (logo === 'bandeau') {
    head = `<div class="sh-banner"><img src="${LOGO.bandeau}" alt=""><div class="svc">${esc(val('s_etab'))}${val('s_svc') ? ' — ' + esc(val('s_svc')) : ''}</div></div>
      <div class="sh-meta" style="margin-top:4px">Date : ${faitDate()}${v('p_heure') ? ' · Prélèvement : ' + esc(v('p_heure')) : ''}</div>`;
  } else {
    head = `<div class="sh-head"><div class="adm">${logo === 'embleme' ? `<img src="${LOGO.embleme}" alt="">` : ''}<div><b>Royaume du Maroc</b><br>Ministère de la Santé et de la Protection Sociale<br>${esc(val('s_etab'))}<br>${esc(val('s_svc'))}</div></div>
      <div class="sh-meta">Date : ${faitDate()}<br>${v('p_heure') ? 'Heure de prélèvement : ' + esc(v('p_heure')) + '<br>' : ''}${v('p_ip') ? 'N° dossier : <b>' + esc(v('p_ip')) + '</b>' : ''}</div></div>`;
  }
  const ck = PAD ? ' class="ck"' : '', li = l => `<li>${PAD ? '<span class="bx"></span>' : ''}${esc(l)}</li>`;
  const list = PAD ? Object.entries(byC).map(([c, its]) => `<div class="sh-cat"><h4>${esc(c)}</h4><ul class="ck">${its.map(x => li(SHORT[x.label] || x.label)).join('')}</ul></div>`).join('')
  : Object.entries(byC).map(([c, its]) => {
    const gs = {}; its.forEach(x => (gs[x.g] ??= []).push(x.label));
    /* single exams first: a lone item printed after a group heading would read as part of that group */
    const ge = Object.entries(gs).sort((a, b) => (a[1].length > 1) - (b[1].length > 1));
    return `<div class="sh-cat"><h4>${esc(c)}</h4>` + ge.map(([g, ls]) =>
      ls.length > 1 ? `<div class="g"><b>${esc(g)}</b></div><ul${ck}>${ls.map(li).join('')}</ul>` : `<ul${ck}>${li(ls[0])}</ul>`).join('') + '</div>';
  }).join('');
  const F = (label, x, w2) => `<div class="pf${w2 ? ' w2' : ''}"><span>${label}</span>${x ? `<b>${esc(x)}</b>` : '<span class="dots"></span>'}</div>`;
  const sexe = v('p_sexe') ? F('Sexe :', v('p_sexe')) : '<div class="pf"><span>Sexe :</span><span class="bx"></span>M <span class="bx"></span>F</div>';
  const pat = F('Nom et prénom :', v('p_nom'), true) + F('Âge :', fmtAge(v('p_age'))) +
    (CS ? F('N° CIN :', v('p_cin').toUpperCase(), true) + sexe
        : F('N° dossier / IP :', v('p_ip')) + F('Lit :', v('p_lit')) + sexe);
  return `${head}
    <div class="sh-title">BON D'EXAMENS PARACLINIQUES${PAD || HAND() ? '<span class="sh-urgbox"><span class="bx"></span>URGENT</span>' : $('p_urg').checked ? '<span class="sh-urg">URGENT</span>' : ''}</div>
    <div class="sh-pat">${pat}</div>
    <div class="sh-rc"><b>Renseignements cliniques :</b> ${esc(v('p_rc'))}${'<div class="ln"></div>'.repeat(v('p_rc') ? 1 : PAD ? 2 : 3)}</div>
    <div class="sh-list${PAD ? ' pad' : ''}">${list}</div>
    ${v('p_autres') ? `<div class="sh-other"><b>Autres examens :</b>\n${esc(v('p_autres'))}</div>` : PAD ? '<div class="sh-other"><b>Autres examens :</b><div class="ln"></div><div class="ln"></div></div>' : ''}
    <div class="sh-foot"><div class="fait">Fait à ${val('s_lieu') ? '<b>' + esc(val('s_lieu')) + '</b>' : '..............................'}, le ${faitDate()}</div><div class="sig">Cachet et signature du médecin</div></div>`;
}
const extraPage = () => { const v = $('s_extra') ? $('s_extra').value : 'on'; return v === 'off' ? false : v === 'blank' ? 'blank' : true; };
function buildSheet(only1) {
  let html = `<div class="pg">${sheetHTML()}</div>`;
  if (!PAD && !only1 && extraPage() === 'blank') html += '<div class="pg blank"></div>';   // page 2: blank sheet
  else if (!PAD && !only1 && extraPage()) {                     // page 2: empty bon for the next patient / handwriting
    PAD = PAD_COMMON = true;
    try { html += `<div class="pg">${sheetHTML()}</div>`; } finally { PAD = PAD_COMMON = false; }
  }
  $('sheet').innerHTML = html;
}
/* paper format: A5 by default, A4 on demand or automatically when the list doesn't fit one A5 page */
const PAGE = { a5: { size: 'A5', mv: 8, mh: 9, w: 148, h: 210 }, a4: { size: 'A4', mv: 12, mh: 13, w: 210, h: 297 } };
const pageCss = document.createElement('style'); document.head.appendChild(pageCss);
const paper = () => $('s_paper').value === 'a4' ? 'a4' : 'a5';
function setPage(f) {
  const P = PAGE[f];
  pageCss.textContent = `@page{size:${P.size} portrait;margin:${P.mv}mm ${P.mh}mm}`;
  $('sheet').className = f;
}
function fits(f) {            // render off-screen at the exact printable width and compare heights (mm → px at 96 dpi)
  const s = $('sheet'), P = PAGE[f];   // pages are measured one by one (page 2 is the blank form, it always fits)
  buildSheet(); s.className = f + ' measuring'; s.style.width = (P.w - 2 * P.mh) + 'mm';
  const ok = [...s.querySelectorAll('.pg')].every(pg => pg.scrollHeight <= (P.h - 2 * P.mv - 3) * 96 / 25.4);
  s.className = f; s.style.width = '';
  return ok;
}
const pick = pref => pref === 'a5' && !fits('a5') ? 'a4' : pref;
let printing = null, printedSnap = null;
const snapNow = () => JSON.stringify([[...sel], DRAFT_F.map(id => $(id).value), $('p_urg').checked]);
function doPrint(other, direct) {
  if (!sel.size && !val('p_autres')) { toast('Aucun examen sélectionné'); return; }
  const pref = other ? (paper() === 'a5' ? 'a4' : 'a5') : paper();
  if (!direct && previewOn()) { openPreview(pref); return; }
  const f = pick(pref);
  printing = f; setPage(f); buildSheet(); printedSnap = snapNow();
  if (f !== pref) toast('Liste trop longue pour un A5 : impression en A4');
  window.print();
}
/* preview: the real #sheet (same DOM, same CSS as on paper) moved into a dialog, pages drawn at their paper size and zoomed to fit */
const previewOn = () => !$('s_prev') || $('s_prev').value !== 'off';
let pv = null;                 // { f, pad } while the preview is open
function openPreview(pref, pad) {
  if (pad) PAD = true;
  const f = pick(pref);
  pv = { f, pad: !!pad };
  setPage(f); buildSheet(!!pad);
  const n = $('sheet').querySelectorAll('.pg').length;
  $('pvTitle').textContent = `Aperçu · ${f.toUpperCase()} · ${n} page${n > 1 ? 's' : ''}${pad ? ' · bon vierge' : ''}`;
  $('pvMsg').textContent = f !== pref ? 'Liste trop longue pour un A5 : passé en A4' : (n > 1 ? (extraPage() === 'blank' ? 'Page 2 : vide' : 'Page 2 : bon vierge pour le patient suivant') : '');
  $('pvFmt').innerHTML = `${f === 'a5' ? 'A4' : 'A5'} <span class="k">F</span>`;
  $('pvZoom').appendChild($('sheet'));
  if (!$('dPrev').open) $('dPrev').showModal();
  fitPreview();
}
function fitPreview() {
  const P = PAGE[pv.f], b = $('pvBody'), z = $('pvZoom'), mm = 96 / 25.4, n = $('sheet').querySelectorAll('.pg').length;
  z.style.zoom = 1;
  const w = n * P.w * mm + (n - 1) * 24 + 40, h = P.h * mm + 40;
  z.style.zoom = Math.min(1.25, (b.clientWidth) / w, (b.clientHeight) / h).toFixed(3);
}
function closePreview() {
  document.body.appendChild($('sheet')); $('pvZoom').style.zoom = '';
  const was = pv; pv = null;
  if (was && was.pad && !printing) PAD = false;
  return was;
}
$('pvFmt').onclick = () => { if (pv) openPreview(pv.f === 'a5' ? 'a4' : 'a5', pv.pad); };
$('dPrev').addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'Enter' || e.key === 'p' || e.key === 'P') { e.preventDefault(); $('dPrev').close('ok'); } return; }
  if (e.key === 'Enter') { e.preventDefault(); $('dPrev').close('ok'); }
  else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); $('pvFmt').click(); }
});
$('dPrev').addEventListener('close', () => {
  const ok = $('dPrev').returnValue === 'ok', was = closePreview(); $('dPrev').returnValue = '';
  if (!ok || !was) return;
  printing = was.f; setPage(was.f);
  if (was.pad) PAD = true; else printedSnap = snapNow();
  buildSheet(was.pad);
  setTimeout(() => window.print(), 30);           // let the dialog finish closing first
});
window.addEventListener('resize', () => { if (pv) fitPreview(); });
window.addEventListener('beforeprint', () => { if (!printing) { const f = pick(paper()); setPage(f); buildSheet(); } });  // browser menu
window.addEventListener('afterprint', () => {
  toast(PAD ? `Bon vierge imprimé en ${(printing || paper()).toUpperCase()}` : `Imprimé en ${(printing || paper()).toUpperCase()}${extraPage() === 'blank' ? ' (+ page 2 vide)' : extraPage() ? ' (+ bon vierge en page 2)' : ''} · X = nouvelle demande`);
  printing = null; PAD = false;
});
/* blank checklist sheet: header + empty patient fields + boxes to tick by hand (common exams, or the current selection) */
function printPad() {
  if (previewOn()) { openPreview(paper(), true); return; }
  PAD = true;
  const f = pick(paper()); printing = f; setPage(f); buildSheet();
  toast(sel.size ? 'Bon vierge avec votre sélection comme liste à cocher' : 'Bon vierge : examens courants à cocher');
  window.print();
}
let fmtT;
function renderFmt() {        // live indicator on the format button, debounced (builds the sheet off-screen)
  clearTimeout(fmtT);
  fmtT = setTimeout(() => {
    if (pv) return;              // never rebuild #sheet under an open preview
    const b = $('bFmt'), p = paper(), over = p === 'a5' && (sel.size || val('p_autres')) && !fits('a5');
    b.textContent = over ? 'A5 → A4' : p.toUpperCase();
    b.classList.toggle('warn', !!over);
    b.title = over ? 'Trop long pour une page A5 : sera imprimé en A4 (F pour changer)' : `Format : ${p.toUpperCase()} (F pour basculer A5/A4)`;
  }, 250);
}
function toggleFmt() { const v = paper() === 'a5' ? 'a4' : 'a5'; $('s_paper').value = v; store.set('s_paper', v); renderFmt(); toast('Format par défaut : ' + v.toUpperCase()); }

function asText() {
  const L = [];
  if (HAND()) { const L2 = []; Object.entries(groupSel()).forEach(([c, its]) => { L2.push(c.toUpperCase() + ' :'); its.forEach(x => L2.push('- ' + x.label)); L2.push(''); });
    if (val('p_autres')) L2.push('AUTRES :\n' + val('p_autres'));
    return ("BON D'EXAMENS PARACLINIQUES\n\n" + L2.join('\n')).trim(); }
  L.push(`BON D'EXAMENS PARACLINIQUES${$('p_urg').checked ? ' — URGENT' : ''}`);
  L.push(`Date : ${fdate(val('p_date'))}${val('p_heure') ? ' — prélèvement ' + val('p_heure') : ''}`);
  if (val('p_nom')) L.push(`Patient : ${val('p_nom')}${val('p_age') ? ', ' + val('p_age') + (/^\d+$/.test(val('p_age')) ? ' ans' : '') : ''}${val('p_sexe') ? ', ' + val('p_sexe') : ''}`);
  if (CS) { if (val('p_cin')) L.push(`CIN : ${val('p_cin').toUpperCase()}`); }
  else if (val('p_ip')) L.push(`N° dossier : ${val('p_ip')}${val('p_lit') ? ' — lit ' + val('p_lit') : ''}`);
  if (val('p_rc')) L.push(`RC : ${val('p_rc')}`);
  L.push('');
  Object.entries(groupSel()).forEach(([c, its]) => { L.push(c.toUpperCase() + ' :'); its.forEach(x => L.push('- ' + x.label)); L.push(''); });
  if (val('p_autres')) L.push('AUTRES :\n' + val('p_autres'));
  return L.join('\n').trim();
}
async function copyText() {
  const t = asText();
  try { await navigator.clipboard.writeText(t); toast('Texte copié'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Texte copié'); } catch (_) { toast('Copie impossible'); }
    ta.remove();
  }
}
let tt; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1700); }

/* ---------- mouse ---------- */
const cat = $('cat');
cat.addEventListener('mousedown', e => { if (e.target.closest('.it,.gh') && document.activeElement === $('q')) e.preventDefault(); });  // keep search focus
cat.addEventListener('click', e => {
  const it = e.target.closest('.it');
  if (it) { cur = +it.dataset.r; activate(cur, e.shiftKey); return; }
  const gh = e.target.closest('.gh');
  if (gh) {
    const [ci, gi] = gh.dataset.g.split('.').map(Number);
    const ids = CAT[ci].g[gi].i.map((_, ii) => `${ci}.${gi}.${ii}`), all = ids.every(i => sel.has(i));
    snapshot(); ids.forEach(i => all ? sel.delete(i) : sel.add(i)); refresh();
  }
});
$('sel').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { snapshot(); sel.delete(b.dataset.rm); refresh(); } });
$('presets').addEventListener('click', e => {
  const d = e.target.closest('[data-del]');
  if (d) {
    e.stopPropagation(); const m = store.get('presets', []), k = +d.dataset.del;
    let ok = true; try { ok = confirm('Supprimer le bilan « ' + m[k].name + ' » ?'); } catch (_) {}
    if (ok) { m.splice(k, 1); store.set('presets', m); renderPresets(); }
    return;
  }
  const b = e.target.closest('[data-p]'); if (b) applyPreset(+b.dataset.p);
});
$('catnav').addEventListener('click', e => {
  const a = e.target.closest('[data-c]'); if (!a) return;
  if (qv()) clearQuery();
  const t = $(a.dataset.c === 'common' ? 'c-common' : 'c' + a.dataset.c); t && t.scrollIntoView({ block: 'start' });
});
$('bPrint').onclick = e => doPrint(e.shiftKey); $('bFmt').onclick = toggleFmt; $('bCopy').onclick = copyText; $('bNew').onclick = () => newRequest();
$('hnFull').onclick = () => setView('assist');
$('views').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) setView(b.dataset.v); });
$('bSave').onclick = savePreset; $('bPad').onclick = printPad; $('bSet').onclick = openSettings; $('bHelp').onclick = () => $('dHelp').showModal();
$('p_urg').addEventListener('change', () => { syncUrg(); saveDraft(); });

/* ---------- keyboard ---------- */
const q = $('q');
q.addEventListener('input', () => render());
q.addEventListener('focus', renderBar); q.addEventListener('blur', renderBar);
q.addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'PageDown' || k === 'PageUp') {
    if (!rows.length) return;
    e.preventDefault();
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[k];
    cur = cur < 0 ? (step > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, cur + step));
    paintCursor();
  } else if (k === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    if (cur >= 0) activate(cur, e.shiftKey);
  } else if (k === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    if (q.value) clearQuery(); else q.blur();
  } else if (k === 'Backspace' && !q.value && sel.size) {
    e.preventDefault();
    const last = [...sel].pop(); snapshot(); sel.delete(last); refresh(); toast('Retiré : ' + BYID[last].label);
  }
});

/* patient fields: Enter → next field, last → search */
FIELDS.forEach((id, i) => {
  const el = $(id);
  el.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const nx = FIELDS[i + 1]; (nx ? $(nx) : q).focus();
    if (!nx) q.select();
  });
});
$('p_nom').addEventListener('blur', e => {
  const t = e.target.value;
  if (t && t === t.toLowerCase()) { e.target.value = t.replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); saveDraft(); }
});
$('p_sexe').addEventListener('input', e => {
  const v = e.target.value.toUpperCase().replace('H', 'M');
  e.target.value = /^[MF]$/.test(v) ? v : '';
});
document.querySelector('aside.order').addEventListener('input', () => { saveDraft(); renderFmt(); syncChips(); renderSteps(); });
/* RC chips: click adds the phrase (", " separated), click again removes it */
const rcParts = () => val('p_rc').split(/\s*[,;]\s*/).filter(Boolean);
function syncChips() { const ps = rcParts().map(norm); document.querySelectorAll('#rcChips [data-c]').forEach(b => b.classList.toggle('on', ps.some(x => x.startsWith(norm(b.dataset.c))))); }
$('rcChips').addEventListener('mousedown', e => e.preventDefault());
$('rcChips').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  const c = b.dataset.c, ps = rcParts(), i = ps.findIndex(x => norm(x).startsWith(norm(c)));
  if (i >= 0) ps.splice(i, 1); else ps.push(c);
  $('p_rc').value = ps.join(', '); saveDraft(); renderFmt(); syncChips();
  if (i < 0 && c === 'Grossesse') { $('p_rc').focus(); $('p_rc').setSelectionRange($('p_rc').value.length, $('p_rc').value.length); toast('Précisez le terme (ex. 12 SA)'); }
});

const isField = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable ||
  (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(el.type)));
const digit = e => { const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); return m ? +m[1] : 0; };  // layout-independent (AZERTY)
function focusSearch() { q.focus(); q.select(); }

document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;          // dialogs handle their own keys (Esc closes)
  const k = e.key, ae = document.activeElement, typing = isField(ae), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'Enter') { e.preventDefault(); doPrint(e.shiftKey); return; }
  if (mod && !e.shiftKey && (k === 'p' || k === 'P')) { e.preventDefault(); doPrint(); return; }
  if (mod && (k === 'k' || k === 'K')) { e.preventDefault(); focusSearch(); return; }
  if (mod && !e.shiftKey && (k === 'z' || k === 'Z') && (!typing || (ae === q && !q.value))) { e.preventDefault(); undoLast(); return; }
  if (e.altKey && !mod && digit(e)) { e.preventDefault(); applyPreset(digit(e) - 1); return; }
  if (typing) { if (k === 'Escape') { ae.blur(); } return; }
  if (mod || e.altKey) return;
  if (digit(e) && !e.shiftKey) { e.preventDefault(); applyPreset(digit(e) - 1); return; }
  const go = id => { e.preventDefault(); $(id).focus(); if ($(id).select) $(id).select(); };
  if (HAND() && 'nrdu'.includes(k.toLowerCase()) && k.length === 1) { e.preventDefault(); toast('Affichage simple : le patient se remplit à la main (M pour changer)'); return; }
  switch (k.toLowerCase()) {
    case '/': case 's': e.preventDefault(); focusSearch(); break;
    case 'n': go('p_nom'); break;
    case 'r': go('p_rc'); break;
    case 'a': go('p_autres'); break;
    case 'd': e.preventDefault(); $('p_date').focus(); break;
    case 'u': e.preventDefault(); $('p_urg').checked = !$('p_urg').checked; syncUrg(); saveDraft(); toast($('p_urg').checked ? 'URGENT activé' : 'URGENT désactivé'); break;
    case 'p': e.preventDefault(); doPrint(); break;
    case 'f': e.preventDefault(); toggleFmt(); break;
    case 'v': e.preventDefault(); printPad(); break;
    case 'c': e.preventDefault(); copyText(); break;
    case 'x': e.preventDefault(); newRequest(); break;
    case 'b': e.preventDefault(); savePreset(); break;
    case 'm': e.preventDefault(); cycleView(); break;
    case ',': e.preventDefault(); openSettings(); break;
    case '?': case 'h': e.preventDefault(); $('dHelp').showModal(); break;
  }
});
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => { renderNotice(); q.focus(); }));
$('dPre').addEventListener('keydown', e => {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (m && !e.ctrlKey && !e.altKey && !e.metaKey) { const b = $('dPreBody').querySelectorAll('input')[+m[1] - 1]; if (b) { e.preventDefault(); b.checked = !b.checked; } }
  else if (e.key === 'Enter') { e.preventDefault(); $('dPre').close('ok'); }
});
$('dPre').addEventListener('close', () => { if ($('dPre').returnValue === 'ok') confirmPreset(); curPreset = null; $('dPre').returnValue = ''; });

/* ---------- init ---------- */
$('p_date').value = today();
const restored = loadDraft();
if (!$('p_date').value) $('p_date').value = today();
setView(VIEW, true); setPage(paper()); syncChips(); syncUrg(); renderPresets(); refresh(); renderNotice(); renderBar();
if (restored) { toast('Demande en cours restaurée · X pour recommencer'); focusSearch(); }
else (HAND() ? q : $('p_nom')).focus();
})();
