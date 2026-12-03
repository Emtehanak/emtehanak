// جسم إنسان ثلاثي الأبعاد — a real WebGL (three.js) anatomical viewer.
//
// What the student can do (the whole brief, nothing else):
//   • تدوير الجسم — drag on the model, use the ◀ ▶ buttons, the
//     rotation slider, the front / side / back quick views, or turn
//     on auto-rotate. The nose / face cue makes the facing obvious.
//   • تكبيره — zoom buttons, zoom slider and mouse wheel (pinch is
//     handled by the browser zoom of the canvas container via the
//     slider/buttons on touch devices).
//   • اختيار الأجهزة والأعضاء طبقة طبقة — a 4-step layer peeler
//     (skin → muscles → inner organs → bones & nerves): each deeper
//     layer fades the ones outside it, exactly like peeling an
//     anatomy model. On top of that, body-system chips filter the
//     organs (nervous, circulatory, respiratory, digestive,
//     urinary, skeletal, muscular, senses) and tapping an organ —
//     on the 3D model itself (raycast) or in the organ list —
//     highlights it in the scene and opens its card with function,
//     fact and the same quick question the 2D plate uses.
//
// The model is built in code from anatomical primitives (lathe-like
// scaled spheres, capsules for limbs, torus ribs, tube vessels) in
// their true relative positions — heart left-of-centre in the chest,
// lungs either side, liver right under the ribs, stomach left,
// kidneys at the back, brain inside the skull. It is a stylised
// teaching model, labelled as such, not a medical scan.
// If WebGL cannot start, the component says so and the screen's 2D
// anatomical plate (the other view on the same tab) still works.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
Bone, Brain, Eye, Hand, Heart, Layers, Pause, Play, RefreshCw,
RotateCcw, RotateCw, Sparkles, ZoomIn, ZoomOut,
} from "lucide-react";
import type { Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ---------------- data ----------------

type SystemId = "nervous" | "circulatory" | "respiratory" | "digestive" | "urinary" | "skeletal" | "muscular" | "senses";

interface Organ3D {
  id: string;
  systemId: SystemId;
  layer: 0 | 1 | 2 | 3; // shallowest layer at which this organ is revealed
  color: string;
  nameAr: string; nameEn: string;
  systemAr: string; systemEn: string;
  funcAr: string; funcEn: string;
  factAr: string; factEn: string;
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
}

const ORGANS_3D: Organ3D[] = [
  { id: "brain", systemId: "nervous", layer: 3, color: "#f49ac1", nameAr: "المخ", nameEn: "Brain", systemAr: "الجهاز العصبي", systemEn: "Nervous system", funcAr: "مركز التحكم في الجسم كله: يفكر ويتذكر ويستقبل الإحساس من الحواس ويرسل أوامر الحركة للعضلات.", funcEn: "The body's control centre: it thinks, remembers, receives senses and sends movement commands to the muscles.", factAr: "المخ فيه حوالي 86 مليار خلية عصبية.", factEn: "The brain has about 86 billion nerve cells.", qAr: "ما وظيفة المخ الأساسية؟", qEn: "What is the brain's main job?", optionsAr: ["ضخ الدم", "التحكم والتفكير", "هضم الطعام", "تنقية الدم"], optionsEn: ["Pumping blood", "Control and thinking", "Digesting food", "Filtering blood"], answer: 1 },
  { id: "eye", systemId: "senses", layer: 0, color: "#42a5f5", nameAr: "العين", nameEn: "Eye", systemAr: "الحواس", systemEn: "Senses", funcAr: "تستقبل الضوء وتحوّله لإشارات عصبية يفسرها المخ كصور — هي حاسة البصر.", funcEn: "It receives light and turns it into nerve signals the brain reads as images — the sense of sight.", factAr: "العين تميز حوالي 10 ملايين لون مختلف.", factEn: "The eye can distinguish about 10 million colours.", qAr: "بأي حاسة نرى الألوان؟", qEn: "Which sense lets us see colours?", optionsAr: ["السمع", "الشم", "البصر", "التذوق"], optionsEn: ["Hearing", "Smell", "Sight", "Taste"], answer: 2 },
  { id: "heart", systemId: "circulatory", layer: 2, color: "#e53935", nameAr: "القلب", nameEn: "Heart", systemAr: "الجهاز الدوري", systemEn: "Circulatory system", funcAr: "مضخة عضلية تضخ الدم المحمل بالأكسجين والغذاء لكل خلايا الجسم، وينبض حوالي 100 ألف مرة في اليوم.", funcEn: "A muscular pump that pushes oxygen- and food-rich blood to every cell; it beats about 100,000 times a day.", factAr: "حجم القلب تقريباً قد قبضة يد صاحبه، ويميل قليلاً لليسار في الصدر — لاحظ مكانه في النموذج.", factEn: "The heart is roughly the size of its owner's fist and sits slightly left in the chest — notice its place in the model.", qAr: "كم حجرة في القلب؟", qEn: "How many chambers does the heart have?", optionsAr: ["حجرتان", "3 حجرات", "4 حجرات", "5 حجرات"], optionsEn: ["2", "3", "4", "5"], answer: 2 },
  { id: "lungs", systemId: "respiratory", layer: 2, color: "#ef9a9a", nameAr: "الرئتان", nameEn: "Lungs", systemAr: "الجهاز التنفسي", systemEn: "Respiratory system", funcAr: "فيهما يتم تبادل الغازات: يدخل الأكسجين للدم ويخرج ثاني أكسيد الكربون مع الزفير.", funcEn: "Where gas exchange happens: oxygen enters the blood and carbon dioxide leaves with each breath out.", factAr: "الرئة اليمنى أكبر قليلاً من اليسرى لأن القلب يشغل مكاناً بجانب اليسرى.", factEn: "The right lung is slightly larger — the heart takes space beside the left one.", qAr: "أي غاز نأخذه من الهواء عند الشهيق؟", qEn: "Which gas do we take in when we breathe in?", optionsAr: ["ثاني أكسيد الكربون", "الأكسجين", "النيتروجين فقط", "الهيدروجين"], optionsEn: ["Carbon dioxide", "Oxygen", "Nitrogen only", "Hydrogen"], answer: 1 },
  { id: "liver", systemId: "digestive", layer: 2, color: "#8e3b2f", nameAr: "الكبد", nameEn: "Liver", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "أكبر غدة في الجسم: يصنع العصارة الصفراوية لهضم الدهون، ويخزن الطاقة، وينقّي الدم من السموم.", funcEn: "The body's largest gland: it makes bile to digest fats, stores energy and cleans toxins from the blood.", factAr: "الكبد يقوم بأكثر من 500 وظيفة مختلفة، ويقع يميناً تحت الضلوع.", factEn: "The liver performs more than 500 different jobs and sits on the right, under the ribs.", qAr: "ماذا يصنع الكبد لهضم الدهون؟", qEn: "What does the liver make to digest fats?", optionsAr: ["اللعاب", "العصارة الصفراوية", "العرق", "الدموع"], optionsEn: ["Saliva", "Bile", "Sweat", "Tears"], answer: 1 },
  { id: "stomach", systemId: "digestive", layer: 2, color: "#f2a541", nameAr: "المعدة", nameEn: "Stomach", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "كيس عضلي يخلط الطعام بالعصارة المعدية ويحوّله لسائل سميك ينتقل للأمعاء.", funcEn: "A muscular bag that churns food with gastric juice into a thick liquid that moves to the intestines.", factAr: "المعدة تجدد بطانتها كل أيام حتى لا تهضم نفسها، وتقع يساراً عكس الكبد.", factEn: "The stomach renews its lining every few days so it doesn't digest itself, and sits on the left, opposite the liver.", qAr: "أين يبدأ هضم الطعام بالعصارة المعدية؟", qEn: "Where does gastric-juice digestion happen?", optionsAr: ["الفم", "المعدة", "الكبد", "الرئة"], optionsEn: ["Mouth", "Stomach", "Liver", "Lung"], answer: 1 },
  { id: "intestines", systemId: "digestive", layer: 2, color: "#ef7aa0", nameAr: "الأمعاء", nameEn: "Intestines", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "الأمعاء الدقيقة تمتص الغذاء المهضوم للدم، والغليظة تمتص الماء وتكوّن الفضلات.", funcEn: "The small intestine absorbs digested food into the blood; the large intestine absorbs water and forms waste.", factAr: "طول الأمعاء الدقيقة حوالي 6 أمتار، ملتفة في البطن كما تراها في النموذج.", factEn: "The small intestine is about 6 metres long, coiled in the abdomen as you see it in the model.", qAr: "أين يُمتص معظم الغذاء للدم؟", qEn: "Where is most food absorbed into the blood?", optionsAr: ["المعدة", "الأمعاء الدقيقة", "الفم", "المريء"], optionsEn: ["Stomach", "Small intestine", "Mouth", "Oesophagus"], answer: 1 },
  { id: "kidneys", systemId: "urinary", layer: 2, color: "#7a1f2b", nameAr: "الكليتان", nameEn: "Kidneys", systemAr: "الجهاز البولي", systemEn: "Urinary system", funcAr: "ترشّح الدم من الفضلات والأملاح الزائدة وتكوّن البول، وتحافظ على توازن الماء في الجسم.", funcEn: "They filter waste and extra salts from the blood to make urine, keeping the body's water balanced.", factAr: "الكليتان ترشحان حوالي 180 لتراً من السوائل يومياً — دوّر النموذج لتراهما في الخلف.", factEn: "The kidneys filter about 180 litres of fluid every day — rotate the model to see them at the back.", qAr: "ما وظيفة الكليتين؟", qEn: "What do the kidneys do?", optionsAr: ["ضخ الدم", "ترشيح الدم وتكوين البول", "هضم الدهون", "إنتاج الأكسجين"], optionsEn: ["Pump blood", "Filter blood and make urine", "Digest fats", "Produce oxygen"], answer: 1 },
  { id: "bones", systemId: "skeletal", layer: 3, color: "#f3ead3", nameAr: "العظام", nameEn: "Bones", systemAr: "الجهاز الهيكلي", systemEn: "Skeletal system", funcAr: "الهيكل العظمي يدعم الجسم ويحمي الأعضاء الداخلية (الجمجمة تحمي المخ والضلوع تحمي القلب والرئتين) ويساعد على الحركة مع العضلات.", funcEn: "The skeleton supports the body, protects inner organs (skull guards the brain, ribs guard heart and lungs) and works with muscles for movement.", factAr: "جسم الإنسان البالغ فيه 206 عظمة، والطفل يولد بحوالي 300 عظمة تلتحم مع النمو.", factEn: "An adult has 206 bones; a baby is born with about 300 that fuse as they grow.", qAr: "كم عظمة في جسم الإنسان البالغ؟", qEn: "How many bones does an adult have?", optionsAr: ["106", "206", "306", "406"], optionsEn: ["106", "206", "306", "406"], answer: 1 },
  { id: "muscles", systemId: "muscular", layer: 1, color: "#c0392b", nameAr: "العضلات", nameEn: "Muscles", systemAr: "الجهاز العضلي", systemEn: "Muscular system", funcAr: "تنقبض وتنبسط لتحريك العظام والمفاصل، وبعضها يعمل دون إرادتنا مثل عضلة القلب وعضلات الهضم.", funcEn: "They contract and relax to move bones and joints; some work without our control, like the heart and digestion muscles.", factAr: "في الجسم أكثر من 600 عضلة — وهي الطبقة التي تراها بعد إزالة الجلد.", factEn: "The body has more than 600 muscles — the layer you see once the skin is peeled away.", qAr: "كيف تتحرك العظام؟", qEn: "How do bones move?", optionsAr: ["بانقباض العضلات وانبساطها", "بالهواء", "بالماء", "بالعظام نفسها"], optionsEn: ["By muscles contracting and relaxing", "By air", "By water", "By bones themselves"], answer: 0 },
  { id: "skin", systemId: "senses", layer: 0, color: "#e9b48c", nameAr: "الجلد", nameEn: "Skin", systemAr: "الحواس والحماية", systemEn: "Senses & protection", funcAr: "أكبر عضو في الجسم: يحمي من الجراثيم، وينظّم الحرارة بالعرق، وفيه مستقبلات اللمس والحرارة والألم.", funcEn: "The body's largest organ: it guards against germs, regulates temperature through sweat, and holds touch, heat and pain receptors.", factAr: "الجلد يتجدد باستمرار — نتخلص من ملايين الخلايا الميتة كل يوم، وهو الطبقة الخارجية في النموذج.", factEn: "Skin renews itself constantly — we shed millions of dead cells daily, and it is the model's outer layer.", qAr: "ما أكبر عضو في جسم الإنسان؟", qEn: "What is the body's largest organ?", optionsAr: ["الكبد", "القلب", "الجلد", "الرئة"], optionsEn: ["Liver", "Heart", "Skin", "Lung"], answer: 2 },
];

const SYSTEMS: Array<{ id: SystemId | "all"; ar: string; en: string }> = [
  { id: "all", ar: "كل الأجهزة", en: "All systems" },
  { id: "nervous", ar: "العصبي", en: "Nervous" },
  { id: "circulatory", ar: "الدوري", en: "Circulatory" },
  { id: "respiratory", ar: "التنفسي", en: "Respiratory" },
  { id: "digestive", ar: "الهضمي", en: "Digestive" },
  { id: "urinary", ar: "البولي", en: "Urinary" },
  { id: "skeletal", ar: "الهيكلي", en: "Skeletal" },
  { id: "muscular", ar: "العضلي", en: "Muscular" },
  { id: "senses", ar: "الحواس", en: "Senses" },
];

const LAYERS: Array<{ ar: string; en: string; hintAr: string; hintEn: string }> = [
  { ar: "١ · الجلد", en: "1 · Skin", hintAr: "الشكل الخارجي الكامل للجسم", hintEn: "The body's complete outer shape" },
  { ar: "٢ · العضلات", en: "2 · Muscles", hintAr: "الجلد صار شفافاً — العضلات الحمراء تحت الجلد", hintEn: "Skin turned clear — the red muscles beneath it" },
  { ar: "٣ · الأعضاء", en: "3 · Organs", hintAr: "العضلات خفتت — الأعضاء الداخلية في أماكنها الحقيقية", hintEn: "Muscles faded — inner organs in their true places" },
  { ar: "٤ · العظام والأعصاب", en: "4 · Bones & nerves", hintAr: "أعمق طبقة: الجمجمة والضلوع والعمود الفقري والأعصاب الصفراء", hintEn: "Deepest layer: skull, ribs, spine and the yellow nerves" },
];

const ORGAN_ICONS: Record<string, typeof Brain> = {
  brain: Brain, eye: Eye, heart: Heart, bones: Bone, skin: Hand,
};

// ---------------- three.js scene ----------------

interface SceneRefs {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  body: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  muscleMat: THREE.MeshStandardMaterial;
  boneMat: THREE.MeshStandardMaterial;
  nerveMat: THREE.MeshStandardMaterial;
  vesselMats: THREE.MeshStandardMaterial[];
  organs: Map<string, { group: THREE.Group; mats: THREE.MeshStandardMaterial[]; baseScale: number }>;
  pickMeshes: THREE.Object3D[];
  raf: number;
}

function std(color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55, metalness: 0.02, ...opts });
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function buildScene(mount: HTMLDivElement): SceneRefs {
  const width = mount.clientWidth || 360;
  const height = mount.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  mount.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.touchAction = "none";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 0.15, 8.2);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 5, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd8ecff, 0.55);
  fill.position.set(-4, 2, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe1b0, 0.7);
  rim.position.set(0, 3, -5);
  scene.add(rim);

  // Ground disc + soft shadow catcher.
  const ground = mesh(new THREE.CircleGeometry(1.7, 48), new THREE.ShadowMaterial({ opacity: 0.16 }), 0, -2.52, 0);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const disc = mesh(new THREE.CircleGeometry(1.55, 48), new THREE.MeshBasicMaterial({ color: 0x0e6b5c, transparent: true, opacity: 0.1 }), 0, -2.53, 0);
  disc.rotation.x = -Math.PI / 2;
  scene.add(disc);
  const ring = mesh(new THREE.RingGeometry(1.55, 1.62, 48), new THREE.MeshBasicMaterial({ color: 0x0e6b5c, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, -2.53, 0);
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);

  const body = new THREE.Group();
  scene.add(body);

  // ----- skin (outer shape) -----
  const skinMat = std("#e9b48c", { roughness: 0.62 });
  const skin = new THREE.Group();
  body.add(skin);
  const addSkin = (m: THREE.Mesh) => { m.castShadow = true; skin.add(m); return m; };
  const head = addSkin(mesh(new THREE.SphereGeometry(0.52, 48, 32), skinMat, 0, 2.02, 0));
  head.scale.set(0.92, 1.08, 0.98);
  // Face cues so rotation is readable: nose + ears.
  addSkin(mesh(new THREE.SphereGeometry(0.09, 20, 16), skinMat, 0, 1.97, 0.5)).scale.set(0.75, 1.1, 0.9);
  addSkin(mesh(new THREE.SphereGeometry(0.09, 16, 12), skinMat, -0.5, 2.02, 0)).scale.set(0.35, 0.8, 0.6);
  addSkin(mesh(new THREE.SphereGeometry(0.09, 16, 12), skinMat, 0.5, 2.02, 0)).scale.set(0.35, 0.8, 0.6);
  addSkin(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.34, 24), skinMat, 0, 1.46, 0));
  const chest = addSkin(mesh(new THREE.SphereGeometry(0.68, 40, 28), skinMat, 0, 0.92, 0));
  chest.scale.set(1, 1.12, 0.66);
  const abdomen = addSkin(mesh(new THREE.SphereGeometry(0.57, 36, 24), skinMat, 0, 0.16, 0));
  abdomen.scale.set(0.95, 1, 0.6);
  const pelvis = addSkin(mesh(new THREE.SphereGeometry(0.55, 36, 24), skinMat, 0, -0.34, 0));
  pelvis.scale.set(1, 0.62, 0.62);
  for (const s of [-1, 1]) {
    const ua = addSkin(mesh(new THREE.CapsuleGeometry(0.145, 0.6, 8, 20), skinMat, s * 0.79, 0.8, 0));
    ua.rotation.z = s * 0.16;
    const fa = addSkin(mesh(new THREE.CapsuleGeometry(0.115, 0.56, 8, 18), skinMat, s * 0.93, 0.06, 0.04));
    fa.rotation.z = s * 0.07;
    addSkin(mesh(new THREE.SphereGeometry(0.13, 18, 14), skinMat, s * 0.98, -0.44, 0.05)).scale.set(0.8, 1.2, 0.45);
    addSkin(mesh(new THREE.CapsuleGeometry(0.2, 0.7, 8, 22), skinMat, s * 0.24, -0.98, 0));
    addSkin(mesh(new THREE.CapsuleGeometry(0.15, 0.7, 8, 20), skinMat, s * 0.25, -1.82, 0));
    addSkin(mesh(new THREE.SphereGeometry(0.16, 18, 14), skinMat, s * 0.25, -2.32, 0.1)).scale.set(0.75, 0.38, 1.45);
  }

  // ----- muscles -----
  const muscleMat = std("#b8322a", { roughness: 0.5 });
  const muscles = new THREE.Group();
  muscles.name = "muscles";
  body.add(muscles);
  const addMuscle = (m: THREE.Mesh) => { muscles.add(m); return m; };
  for (const s of [-1, 1]) {
    const pec = addMuscle(mesh(new THREE.SphereGeometry(0.27, 24, 18), muscleMat, s * 0.29, 1.08, 0.36));
    pec.scale.set(1, 0.78, 0.42);
    const ua = addMuscle(mesh(new THREE.CapsuleGeometry(0.115, 0.55, 8, 18), muscleMat, s * 0.78, 0.82, 0.02));
    ua.rotation.z = s * 0.16;
    addMuscle(mesh(new THREE.CapsuleGeometry(0.095, 0.5, 8, 16), muscleMat, s * 0.92, 0.08, 0.05)).rotation.z = s * 0.07;
    addMuscle(mesh(new THREE.CapsuleGeometry(0.165, 0.65, 8, 20), muscleMat, s * 0.24, -0.96, 0.03));
    addMuscle(mesh(new THREE.CapsuleGeometry(0.12, 0.65, 8, 18), muscleMat, s * 0.25, -1.8, 0.03));
    // Back muscles (visible from behind).
    const trap = addMuscle(mesh(new THREE.SphereGeometry(0.3, 22, 16), muscleMat, s * 0.26, 1.12, -0.34));
    trap.scale.set(1, 0.9, 0.35);
  }
  for (let r = 0; r < 3; r += 1) {
    for (const s of [-1, 1]) {
      const ab = addMuscle(mesh(new THREE.SphereGeometry(0.13, 18, 14), muscleMat, s * 0.16, 0.38 - r * 0.24, 0.33));
      ab.scale.set(1, 0.85, 0.4);
    }
  }
  addMuscle(mesh(new THREE.SphereGeometry(0.3, 22, 16), muscleMat, 0, 1.98, -0.08)).scale.set(0.85, 0.95, 0.85); // neck/back of head muscle mass under skull

  // ----- bones -----
  const boneMat = std("#f3ead3", { roughness: 0.35 });
  const bones = new THREE.Group();
  bones.name = "bones";
  body.add(bones);
  const addBone = (m: THREE.Mesh) => { bones.add(m); return m; };
  const skull = addBone(mesh(new THREE.SphereGeometry(0.46, 36, 26), boneMat, 0, 2.05, 0));
  skull.scale.set(0.9, 1.02, 0.94);
  addBone(mesh(new THREE.SphereGeometry(0.2, 20, 14), boneMat, 0, 1.82, 0.3)).scale.set(1.15, 0.7, 0.7); // jaw block
  addBone(mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.6, 14), boneMat, 0, 0.52, -0.14));
  for (let i = 0; i < 4; i += 1) {
    const rib = addBone(mesh(new THREE.TorusGeometry(0.5 - i * 0.015, 0.032, 10, 36), boneMat, 0, 1.2 - i * 0.17, 0.02));
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.08, 0.78, 1);
  }
  const pelvisBone = addBone(mesh(new THREE.TorusGeometry(0.34, 0.07, 12, 28), boneMat, 0, -0.36, 0));
  pelvisBone.rotation.x = Math.PI / 2;
  pelvisBone.scale.set(1.15, 0.8, 1);
  for (const s of [-1, 1]) {
    addBone(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 10), boneMat, s * 0.79, 0.8, 0)).rotation.z = s * 0.16;
    addBone(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.66, 10), boneMat, s * 0.92, 0.06, 0)).rotation.z = s * 0.07;
    addBone(mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.85, 12), boneMat, s * 0.24, -0.98, 0));
    addBone(mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.85, 12), boneMat, s * 0.25, -1.82, 0));
  }

  // ----- nerves (yellow) -----
  const nerveMat = std("#f5c81e", { roughness: 0.4, emissive: new THREE.Color("#7a5c00"), emissiveIntensity: 0.35 });
  const nerves = new THREE.Group();
  nerves.name = "nerves";
  body.add(nerves);
  nerves.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.7, 10), nerveMat, 0, 0.5, -0.22));
  for (const s of [-1, 1]) {
    const armNerve = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8), nerveMat, s * 0.86, 0.42, -0.06);
    armNerve.rotation.z = s * 0.12;
    nerves.add(armNerve);
    const legNerve = mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.85, 8), nerveMat, s * 0.24, -1.35, -0.07);
    nerves.add(legNerve);
    const branch = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), nerveMat, s * 0.3, 0.72, -0.2);
    branch.rotation.z = s * 1.15;
    nerves.add(branch);
  }

  // ----- vessels (aorta + vena, red/blue) -----
  const aortaMat = std("#d32f2f", { roughness: 0.4 });
  const veinMat = std("#3f6fd8", { roughness: 0.4 });
  const vessels = new THREE.Group();
  vessels.name = "vessels";
  body.add(vessels);
  vessels.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.25, 12), aortaMat, -0.06, 0.72, 0.16));
  vessels.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 12), veinMat, 0.07, 0.72, 0.14));
  const arch = mesh(new THREE.TorusGeometry(0.16, 0.048, 10, 20, Math.PI), aortaMat, -0.06, 1.36, 0.16);
  vessels.add(arch);
  for (const s of [-1, 1]) {
    const bv = mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.2, 8), aortaMat, s * 0.85, 0.45, 0.08);
    bv.rotation.z = s * 0.13;
    vessels.add(bv);
    const lv = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.8, 8), veinMat, s * 0.27, -1.3, 0.08);
    vessels.add(lv);
  }

  // ----- organs (pickable) -----
  const organs = new Map<string, { group: THREE.Group; mats: THREE.MeshStandardMaterial[]; baseScale: number }>();
  const pickMeshes: THREE.Object3D[] = [];
  const organGroup = new THREE.Group();
  organGroup.name = "organs";
  body.add(organGroup);

  const registerOrgan = (id: string, group: THREE.Group) => {
    const mats: THREE.MeshStandardMaterial[] = [];
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.userData.organId = id;
        m.castShadow = true;
        pickMeshes.push(m);
        const mat = m.material as THREE.MeshStandardMaterial;
        if (!mats.includes(mat)) mats.push(mat);
      }
    });
    organGroup.add(group);
    organs.set(id, { group, mats, baseScale: 1 });
  };

  // Brain — inside the skull.
  {
    const g = new THREE.Group();
    const bm = std("#f49ac1", { roughness: 0.45 });
    const b = mesh(new THREE.SphereGeometry(0.36, 32, 24), bm, 0, 2.08, 0.02);
    b.scale.set(0.92, 0.78, 1);
    g.add(b);
    const groove = mesh(new THREE.BoxGeometry(0.02, 0.2, 0.5), std("#e57ba6", { roughness: 0.5 }), 0, 2.12, 0.02);
    g.add(groove);
    registerOrgan("brain", g);
  }
  // Eyes — pair on the face.
  {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const white = mesh(new THREE.SphereGeometry(0.085, 20, 16), std("#ffffff", { roughness: 0.25 }), s * 0.19, 2.06, 0.44);
      const iris = mesh(new THREE.SphereGeometry(0.042, 16, 12), std("#2b2b2b", { roughness: 0.2 }), s * 0.19, 2.06, 0.515);
      g.add(white, iris);
    }
    registerOrgan("eye", g);
  }
  // Heart — left of centre in the chest, with a tip cone.
  {
    const g = new THREE.Group();
    const hm = std("#e53935", { roughness: 0.38, emissive: new THREE.Color("#5d0d0d"), emissiveIntensity: 0.4 });
    const top = mesh(new THREE.SphereGeometry(0.235, 28, 22), hm, 0.13, 1.02, 0.3);
    top.scale.set(0.95, 0.95, 0.9);
    const tip = mesh(new THREE.ConeGeometry(0.17, 0.3, 24), hm, 0.08, 0.8, 0.3);
    tip.rotation.z = 0.5;
    tip.rotation.x = Math.PI;
    g.add(top, tip);
    registerOrgan("heart", g);
  }
  // Lungs — either side of the heart.
  {
    const g = new THREE.Group();
    const lm = std("#ef9a9a", { roughness: 0.5 });
    for (const s of [-1, 1]) {
      const lung = mesh(new THREE.SphereGeometry(0.35, 28, 22), lm, s * 0.36, 1.0, 0.1);
      lung.scale.set(0.72, 1.28, 0.6);
      g.add(lung);
    }
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 12), std("#d77f7f", { roughness: 0.5 }), 0, 1.38, 0.1));
    registerOrgan("lungs", g);
  }
  // Liver — wide, right under the ribs.
  {
    const g = new THREE.Group();
    const lv = mesh(new THREE.SphereGeometry(0.36, 28, 20), std("#8e3b2f", { roughness: 0.45 }), 0.17, 0.52, 0.24);
    lv.scale.set(1.5, 0.55, 0.72);
    g.add(lv);
    registerOrgan("liver", g);
  }
  // Stomach — left, J-shaped bag (squashed tilted sphere).
  {
    const g = new THREE.Group();
    const st = mesh(new THREE.SphereGeometry(0.26, 26, 20), std("#f2a541", { roughness: 0.45 }), -0.21, 0.44, 0.24);
    st.scale.set(1.05, 0.9, 0.75);
    st.rotation.z = 0.45;
    g.add(st);
    registerOrgan("stomach", g);
  }
  // Intestines — coiled loops in the abdomen.
  {
    const g = new THREE.Group();
    const im = std("#ef7aa0", { roughness: 0.5 });
    const frame = mesh(new THREE.TorusGeometry(0.3, 0.07, 12, 28), std("#d95d84", { roughness: 0.5 }), 0, 0.02, 0.22);
    frame.scale.set(1, 1.15, 0.6);
    g.add(frame);
    for (let i = 0; i < 4; i += 1) {
      const loop = mesh(new THREE.TorusGeometry(0.11, 0.05, 10, 20), im, (i % 2 === 0 ? -0.11 : 0.11), 0.14 - Math.floor(i / 2) * 0.22, 0.26);
      loop.rotation.x = 0.5;
      g.add(loop);
    }
    registerOrgan("intestines", g);
  }
  // Kidneys — at the back (rotate the model to see them).
  {
    const g = new THREE.Group();
    const km = std("#7a1f2b", { roughness: 0.45 });
    for (const s of [-1, 1]) {
      const k = mesh(new THREE.SphereGeometry(0.17, 22, 18), km, s * 0.33, 0.36, -0.22);
      k.scale.set(0.75, 1.15, 0.6);
      g.add(k);
    }
    registerOrgan("kidneys", g);
  }
  // Bones / muscles / skin are whole groups, registered for highlight.
  organs.set("bones", { group: bones, mats: [boneMat], baseScale: 1 });
  organs.set("muscles", { group: muscles, mats: [muscleMat], baseScale: 1 });
  organs.set("skin", { group: skin, mats: [skinMat], baseScale: 1 });
  bones.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).userData.organId = "bones"; pickMeshes.push(o); } });
  muscles.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).userData.organId = "muscles"; pickMeshes.push(o); } });

  body.rotation.y = -0.45;

  const refs: SceneRefs = {
    renderer, scene, camera, body,
    skinMat, muscleMat, boneMat, nerveMat,
    vesselMats: [aortaMat, veinMat],
    organs, pickMeshes, raf: 0,
  };
  (body as THREE.Group & { __refs?: SceneRefs }).__refs = refs;
  // Keep group handles reachable for the visibility pass.
  (scene as THREE.Scene & { __groups?: Record<string, THREE.Group> }).__groups = { skin, muscles, bones, nerves, vessels, organGroup };
  return refs;
}

function groupsOf(refs: SceneRefs): Record<string, THREE.Group> {
  return (refs.scene as THREE.Scene & { __groups?: Record<string, THREE.Group> }).__groups ?? {};
}

// ---------------- component ----------------

export function HumanBody3D({ lang }: { lang: Lang }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const refsRef = useRef<SceneRefs | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [layer, setLayer] = useState(2);
  const [systemFilter, setSystemFilter] = useState<SystemId | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>("heart");
  const [picked, setPicked] = useState<number | null>(null);
  const [rotY, setRotY] = useState(-26);
  const [rotX, setRotX] = useState(4);
  const [zoom, setZoom] = useState(1);
  const [autoRotate, setAutoRotate] = useState(false);

  const rotYRef = useRef(rotY);
  const rotXRef = useRef(rotX);
  const zoomRef = useRef(zoom);
  const autoRef = useRef(autoRotate);
  rotYRef.current = rotY;
  rotXRef.current = rotX;
  zoomRef.current = zoom;
  autoRef.current = autoRotate;
  const dragRef = useRef<{ down: boolean; x: number; y: number; moved: number; pointerId: number } | null>(null);

  const selected = ORGANS_3D.find((o) => o.id === selectedId) ?? null;
  const SelIcon = selected ? (ORGAN_ICONS[selected.id] ?? Sparkles) : Sparkles;

  const pickOrgan = (o: Organ3D) => {
    setSelectedId(o.id);
    setPicked(null);
    if (layer < o.layer) setLayer(o.layer);
    if (systemFilter !== "all" && o.systemId !== systemFilter) setSystemFilter("all");
  };

  // ---- build the scene once ----
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let refs: SceneRefs;
    try {
      refs = buildScene(mount);
    } catch {
      setWebglError(true);
      return;
    }
    refsRef.current = refs;
    const clock = new THREE.Clock();
    const animate = () => {
      refs.raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (autoRef.current) {
        rotYRef.current = ((rotYRef.current + 0.45 + 180) % 360) - 180;
        setRotY(rotYRef.current);
      }
      refs.body.rotation.y = THREE.MathUtils.degToRad(rotYRef.current);
      refs.body.rotation.x = THREE.MathUtils.degToRad(rotXRef.current);
      const z = zoomRef.current;
      refs.body.scale.setScalar(z);
      refs.body.position.y = Math.sin(t * 1.1) * 0.03;
      // Living touches: heartbeat + breathing.
      const heart = refs.organs.get("heart");
      if (heart) heart.group.scale.setScalar(heart.baseScale * (1 + Math.max(0, Math.sin(t * 4.2)) * 0.07));
      const lungs = refs.organs.get("lungs");
      if (lungs) lungs.group.scale.set(1, 1 + Math.sin(t * 1.5) * 0.035, 1);
      refs.renderer.render(refs.scene, refs.camera);
    };
    animate();
    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth || 360;
      const h = mount.clientHeight || 480;
      refs.camera.aspect = w / h;
      refs.camera.updateProjectionMatrix();
      refs.renderer.setSize(w, h);
    });
    ro.observe(mount);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(refs.raf);
      refs.renderer.dispose();
      mount.removeChild(refs.renderer.domElement);
      refsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- layer / system / selection visibility pass ----
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;
    const g = groupsOf(refs);
    const skin = g.skin; const muscles = g.muscles; const bones = g.bones;
    const nerves = g.nerves; const vessels = g.vessels; const organGroup = g.organGroup;
    if (!skin || !muscles || !bones || !nerves || !vessels || !organGroup) return;

    const setMat = (m: THREE.MeshStandardMaterial, opacity: number) => {
      m.transparent = opacity < 1;
      m.opacity = opacity;
      m.depthWrite = opacity >= 0.95;
      m.needsUpdate = true;
    };

    if (layer === 0) {
      setMat(refs.skinMat, 1);
      skin.visible = true; muscles.visible = false; organGroup.visible = true;
      bones.visible = false; nerves.visible = false; vessels.visible = false;
    } else if (layer === 1) {
      setMat(refs.skinMat, 0.15);
      skin.visible = true; muscles.visible = true; organGroup.visible = false;
      bones.visible = false; nerves.visible = false; vessels.visible = false;
      setMat(refs.muscleMat, 1);
    } else if (layer === 2) {
      setMat(refs.skinMat, 0.09);
      skin.visible = true; muscles.visible = true; organGroup.visible = true;
      bones.visible = true; nerves.visible = false; vessels.visible = true;
      setMat(refs.muscleMat, 0.22);
      setMat(refs.boneMat, 0.3);
      refs.vesselMats.forEach((m) => setMat(m, 0.9));
    } else {
      setMat(refs.skinMat, 0.06);
      skin.visible = true; muscles.visible = false; organGroup.visible = true;
      bones.visible = true; nerves.visible = true; vessels.visible = false;
      setMat(refs.boneMat, 1);
      setMat(refs.nerveMat, 1);
    }

    // Organs: dim by layer (an organ appears at its own layer and
    // deeper), by system filter, and highlight the selection.
    for (const o of ORGANS_3D) {
      const entry = refs.organs.get(o.id);
      if (!entry) continue;
      if (o.id === "skin" || o.id === "muscles" || o.id === "bones") continue; // handled as whole layers above
      const revealed = layer >= o.layer || (layer === 1 && o.id === "eye");
      const inSystem = systemFilter === "all" || o.systemId === systemFilter;
      const isSel = selectedId === o.id;
      let opacity = !revealed ? 0 : inSystem ? 1 : 0.13;
      if (layer === 3 && o.id !== "brain" && o.id !== "eye") opacity = Math.min(opacity, 0.3);
      entry.group.visible = opacity > 0;
      entry.mats.forEach((m) => {
        setMat(m, opacity);
        if ("emissive" in m) {
          m.emissive = new THREE.Color(isSel && opacity === 1 ? o.color : "#000000");
          m.emissiveIntensity = isSel && opacity === 1 ? 0.45 : (o.id === "heart" ? 0.4 : 0);
        }
      });
      entry.baseScale = isSel ? 1.22 : 1;
      if (o.id !== "heart" && o.id !== "lungs") entry.group.scale.setScalar(entry.baseScale);
      if (o.id === "lungs") entry.group.scale.set(entry.baseScale, entry.baseScale, entry.baseScale);
    }
    // Whole-layer highlight for bones / muscles selection.
    if (selectedId === "bones") refs.boneMat.emissive = new THREE.Color("#8a7a3a");
    else refs.boneMat.emissive = new THREE.Color("#000000");
    if (selectedId === "muscles") refs.muscleMat.emissive = new THREE.Color("#5d0d0d");
    else refs.muscleMat.emissive = new THREE.Color("#000000");
  }, [layer, systemFilter, selectedId]);

  // ---- pointer: drag to rotate, tap to pick ----
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { down: true, x: e.clientX, y: e.clientY, moved: 0, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d?.down) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    d.x = e.clientX; d.y = e.clientY;
    setRotY((v) => Math.max(-180, Math.min(180, v + dx * 0.55)));
    setRotX((v) => Math.max(-22, Math.min(22, v - dy * 0.3)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.moved > 7) return;
    // A tap: raycast into the organs.
    const refs = refsRef.current;
    const mount = mountRef.current;
    if (!refs || !mount) return;
    const rect = mount.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, refs.camera);
    const hits = ray.intersectObjects(refs.pickMeshes, false);
    const hit = hits.find((h) => {
      const id = (h.object as THREE.Mesh).userData.organId as string | undefined;
      if (!id) return false;
      const o = ORGANS_3D.find((x) => x.id === id);
      return o !== undefined && layer >= Math.min(o.layer, 2);
    });
    if (hit) {
      const id = (hit.object as THREE.Mesh).userData.organId as string;
      const o = ORGANS_3D.find((x) => x.id === id);
      if (o) pickOrgan(o);
    }
  };
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    setZoom((z) => Math.max(0.65, Math.min(1.9, z - Math.sign(e.deltaY) * 0.08)));
  };

  const norm = ((rotY % 360) + 360) % 360;
  const viewLabel = norm < 45 || norm >= 315
    ? L(lang, "منظر أمامي", "Front view")
    : norm < 135
      ? L(lang, "منظر جانبي", "Side view")
      : norm < 225
        ? L(lang, "منظر خلفي — لاحظ الكليتين والأعصاب", "Back view — notice the kidneys & nerves")
        : L(lang, "منظر جانبي", "Side view");
  const layerInfo = LAYERS[layer] ?? LAYERS[0]!;
  const visibleOrgans = ORGANS_3D.filter((o) => systemFilter === "all" || o.systemId === systemFilter);

  const btnCls = "flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink active:scale-95 transition";

  return (
    <div>
      <p className="mb-3 text-sm leading-relaxed text-dim">
        {L(lang, "نموذج تعليمي ثلاثي الأبعاد: اسحب بإصبعك لتدوير الجسم، وكبّر و صغّر، وانزل طبقة طبقة من الجلد للعضلات للأعضاء للعظام — واضغط أي عضو في النموذج أو من القائمة لتعرف وظيفته.", "A 3D teaching model: drag to rotate the body, zoom in and out, peel it layer by layer — skin, muscles, organs, bones — and tap any organ on the model or in the list to learn what it does.")}
      </p>

      {/* 3D viewport */}
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div className="relative">
          <div
            ref={mountRef}
            role="application"
            aria-label={L(lang, "جسم إنسان ثلاثي الأبعاد — اسحب للتدوير واضغط على عضو لاختياره", "3D human body — drag to rotate, tap an organ to select it")}
            className="h-115 w-full cursor-grab active:cursor-grabbing"
            style={{ background: "radial-gradient(120% 90% at 50% 0%, var(--accent-soft) 0%, var(--surface) 62%)", touchAction: "none" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onWheel={onWheel}
          />
          {webglError && (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
              <p className="rounded-2xl bg-surface px-4 py-3 text-sm font-bold text-ink shadow">
                {L(lang, "المتصفح لم يستطع تشغيل العرض ثلاثي الأبعاد هنا — جرّب العرض ثنائي الأبعاد (اللوحة التشريحية) في الأعلى، ففيه نفس الأعضاء والأسئلة.", "This browser could not start the 3D view here — try the 2D anatomical plate above; it has the same organs and questions.")}
              </p>
            </div>
          )}
          <span className="pointer-events-none absolute start-3 top-3 rounded-full bg-surface/90 px-3 py-1 text-[11px] font-bold text-accent shadow-sm">{viewLabel}</span>
          <span className="pointer-events-none absolute end-3 top-3 flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold shadow-sm" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Layers className="h-3.5 w-3.5" /> {L(lang, layerInfo.ar, layerInfo.en)}
          </span>
          <span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-surface/90 px-3 py-1 text-[11px] font-bold text-dim shadow-sm">
            {L(lang, "اسحب للتدوير · اضغط عضواً لاختياره", "Drag to rotate · tap an organ")}
          </span>
          <span dir="ltr" className="pointer-events-none absolute bottom-3 end-3 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-black text-dim shadow-sm">{Math.round(zoom * 100)}%</span>
        </div>

        {/* rotate / zoom controls — every motion also has a button,
            so nothing depends on dragging alone */}
        <div className="grid grid-cols-4 gap-2 border-t border-line p-3">
          <button type="button" className={btnCls} aria-label={L(lang, "دوّر لليسار", "Rotate left")} onClick={() => setRotY((v) => Math.max(-180, v - 30))}>
            <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "يسار", "Left")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "دوّر لليمين", "Rotate right")} onClick={() => setRotY((v) => Math.min(180, v + 30))}>
            <RotateCw className="h-4.5 w-4.5" /> {L(lang, "يمين", "Right")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "تكبير", "Zoom in")} onClick={() => setZoom((z) => Math.min(1.9, +(z + 0.15).toFixed(2)))}>
            <ZoomIn className="h-4.5 w-4.5" /> {L(lang, "كبّر", "Zoom")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "تصغير", "Zoom out")} onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}>
            <ZoomOut className="h-4.5 w-4.5" /> {L(lang, "صغّر", "Out")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "منظر أمامي", "Front view")} onClick={() => { setRotY(0); setRotX(4); }}>
            {L(lang, "أمامي", "Front")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "منظر جانبي", "Side view")} onClick={() => { setRotY(90); setRotX(4); }}>
            {L(lang, "جانبي", "Side")}
          </button>
          <button type="button" className={btnCls} aria-label={L(lang, "منظر خلفي", "Back view")} onClick={() => { setRotY(180); setRotX(4); }}>
            {L(lang, "خلفي", "Back")}
          </button>
          <button type="button" className={btnCls} aria-label={autoRotate ? L(lang, "إيقاف التدوير التلقائي", "Stop auto-rotate") : L(lang, "تدوير تلقائي", "Auto-rotate")}
            onClick={() => setAutoRotate((a) => !a)}
            style={autoRotate ? { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" } : undefined}>
            {autoRotate ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />} {L(lang, "تلقائي", "Auto")}
          </button>
        </div>
        <div className="grid gap-2 px-3 pb-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-bold text-dim">
            <span className="shrink-0">{L(lang, "التدوير", "Rotation")}</span>
            <input type="range" min={-180} max={180} step={2} value={rotY} onChange={(e) => setRotY(Number(e.target.value))}
              aria-label={L(lang, "زاوية تدوير الجسم", "Body rotation angle")} className="min-h-9 w-full accent-[#0e6b5c]" />
            <span dir="ltr" className="w-10 shrink-0 text-center">{Math.round(rotY)}°</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-dim">
            <span className="shrink-0">{L(lang, "التكبير", "Zoom")}</span>
            <input type="range" min={0.65} max={1.9} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))}
              aria-label={L(lang, "تكبير الجسم", "Body zoom")} className="min-h-9 w-full accent-[#0e6b5c]" />
            <button type="button" onClick={() => { setRotY(-26); setRotX(4); setZoom(1); setAutoRotate(false); }}
              aria-label={L(lang, "إعادة ضبط العرض", "Reset view")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface2 text-ink">
              <RefreshCw className="h-4 w-4" />
            </button>
          </label>
        </div>
      </div>

      {/* Layers — peel the body layer by layer */}
      <h3 className="mt-4 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
        <Layers className="h-4.5 w-4.5 text-accent" /> {L(lang, "الطبقات — طبقة طبقة", "Layers — one layer at a time")}
      </h3>
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label={L(lang, "طبقات الجسم", "Body layers")}>
        {LAYERS.map((ly, i) => (
          <button key={ly.ar} type="button" onClick={() => setLayer(i)} aria-pressed={layer === i}
            className="min-h-11 rounded-xl px-1 text-xs font-bold transition active:scale-95"
            style={layer === i ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--ink)" }}>
            {L(lang, ly.ar, ly.en)}
          </button>
        ))}
      </div>
      <input type="range" min={0} max={3} step={1} value={layer} onChange={(e) => setLayer(Number(e.target.value))}
        aria-label={L(lang, "عمق الطبقة", "Layer depth")} className="mt-1 min-h-9 w-full accent-[#0e6b5c]" />
      <p className="text-xs leading-relaxed text-dim" role="status">{L(lang, layerInfo.hintAr, layerInfo.hintEn)}</p>

      {/* Systems filter */}
      <h3 className="mt-4 font-display text-sm font-bold text-ink">{L(lang, "أجهزة الجسم", "Body systems")}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختيار جهاز الجسم", "Choose a body system")}>
        {SYSTEMS.map((s) => (
          <button key={s.id} type="button" onClick={() => setSystemFilter(s.id)} aria-pressed={systemFilter === s.id}
            className="min-h-9 rounded-full px-3 text-xs font-bold transition active:scale-95"
            style={systemFilter === s.id ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--ink)" }}>
            {L(lang, s.ar, s.en)}
          </button>
        ))}
      </div>

      {/* Organ list */}
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "الأعضاء", "Organs")}>
        {visibleOrgans.map((o, i) => (
          <button key={o.id} type="button" onClick={() => pickOrgan(o)}
            className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition active:scale-95"
            style={selectedId === o.id ? { background: "var(--gold)", color: "#fff" } : { background: "var(--surface)", border: "1.5px solid var(--border)", color: "var(--ink)" }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: o.color, border: "1px solid rgba(0,0,0,0.2)" }} />
            {i + 1}. {L(lang, o.nameAr, o.nameEn)}
          </button>
        ))}
        {visibleOrgans.length === 0 && (
          <p className="text-sm text-dim">{L(lang, "لا أعضاء في هذا الجهاز هنا.", "No organs in this system here.")}</p>
        )}
      </div>

      {/* Selected organ card + quick question (same content as the plate) */}
      {selected && (
        <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
          <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-ink">
            <SelIcon className="h-5 w-5 text-accent" /> {L(lang, selected.nameAr, selected.nameEn)}
            <span className="rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-bold text-accent">{L(lang, selected.systemAr, selected.systemEn)}</span>
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {L(lang, LAYERS[selected.layer]?.ar ?? "", LAYERS[selected.layer]?.en ?? "")}
            </span>
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, selected.funcAr, selected.funcEn)}</p>
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} /> {L(lang, selected.factAr, selected.factEn)}
          </p>
          <p className="mt-3 font-display text-sm font-bold text-ink">{L(lang, selected.qAr, selected.qEn)}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(lang === "ar" ? selected.optionsAr : selected.optionsEn).map((opt, i) => {
              const isRight = picked !== null && i === selected.answer;
              const isWrong = picked === i && i !== selected.answer;
              return (
                <button key={opt} type="button" onClick={() => setPicked(i)}
                  className="min-h-11 rounded-xl border-2 px-2 text-sm font-bold"
                  style={isRight
                    ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--good)" }
                    : isWrong
                      ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--bad)" }
                      : { borderColor: "var(--border)", color: "var(--ink)" }}>
                  {opt} {isRight ? "✓" : isWrong ? "✗" : ""}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <p className="mt-2 text-sm font-bold" role="status" style={{ color: picked === selected.answer ? "var(--good)" : "var(--bad)" }}>
              {picked === selected.answer ? L(lang, "إجابة صحيحة! أحسنت", "Correct! Well done") : L(lang, "مش صح — بص على الإجابة الخضراء", "Not quite — look at the green answer")}
            </p>
          )}
        </article>
      )}
    </div>
  );
}
