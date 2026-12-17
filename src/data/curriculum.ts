import { ExamLevel, PlanType, SecondaryStream, SubjectDefinition, SubjectId } from '../types';

export const SUBJECTS: SubjectDefinition[] = [
  {
    id: 'cdp',
    name: 'बालमानसशास्त्र व अध्यापनशास्त्र',
    shortName: 'बालमानसशास्त्र',
    description: 'बालविकास, अध्ययन उपपत्ती, बुद्धिमत्ता, समावेशक शिक्षण व शैक्षणिक धोरणे',
    levels: ['primary', 'secondary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'मानसशास्त्र व शैक्षणिक मानसशास्त्र',
        subtitle: 'मनोविज्ञानाच्या शाखा, संप्रदाय व अभ्यास पद्धती',
      },
      {
        chapterNo: 2,
        title: 'प्राथमिक व प्रारंभिक शालेय बालकांचा विकास',
        subtitle: 'वाढ, विकासाची तत्त्वे, अवस्था, आनुवंशिकता व परिसर',
      },
      {
        chapterNo: 3,
        title: 'बुद्धिमत्ता व सृजनशीलता',
        subtitle: 'बुद्ध्यांक, बहुविध बुद्धिमत्ता सिद्धांत व अपसारी चिंतन',
      },
      {
        chapterNo: 4,
        title: 'भाषा व विचार',
        subtitle: 'भाषा विकास, चॉम्स्की, वाचन तंत्रे व संप्रेशन',
      },
      {
        chapterNo: 5,
        title: 'अध्ययन : प्रक्रिया व सिद्धांत',
        subtitle: 'थॉर्नडाईक, पॅव्हलॉव्ह, स्किनर, कोहलर, पियाजे व वायगॉटस्की',
      },
      {
        chapterNo: 6,
        title: 'शिक्षण पद्धती व मूल्यमापन',
        subtitle: 'अध्यापन तंत्रे, निदानात्मक व सातत्यपूर्ण सर्वंकष मूल्यमापन',
      },
      {
        chapterNo: 7,
        title: 'भावना (संवेग) व अभिप्रेरणा',
        subtitle: 'मॅकडुगलचे संवेग, प्रेरणा चक्र, अभिरुची व अवधान',
      },
      {
        chapterNo: 8,
        title: 'समावेशी शिक्षण व विशेष गरजा असलेली बालके',
        subtitle: 'अध्ययन अक्षमता, दिव्यांगत्व व सर्वसमावेशक वर्गखोली',
      },
      {
        chapterNo: 9,
        title: 'चेतासंस्था व शैक्षणिक मानसशास्त्र',
        subtitle: 'न्यूरॉन, मेंदूचे भाग, पाल्या व स्वायत्त चेतासंस्था',
      },
      {
        chapterNo: 10,
        title: 'मानसिक विकृती व मानसोपचार',
        subtitle: 'मानसिक आरोग्य, संरक्षण यंत्रणा व उपचारात्मक पद्धती',
      },
      {
        chapterNo: 11,
        title: 'चिंतन व समस्या-निराकरण',
        subtitle: 'तर्कशक्ती, उद्गमन-निगमन, संप्रत्यय निर्मिती व सृजनशीलता',
      },
      {
        chapterNo: 12,
        title: 'मानवी स्मृती व विस्मरण',
        subtitle: 'स्मृतीचे प्रकार, लघुकालीन-दीर्घकालीन स्मृती व एबिंगहास',
      },
      {
        chapterNo: 13,
        title: 'मार्गदर्शन व समुपदेशन',
        subtitle: 'शैक्षणिक-व्यावसायिक मार्गदर्शन आणि समुपदेशन पद्धती',
      },
      {
        chapterNo: 14,
        title: 'व्यक्तिमत्त्व',
        subtitle: 'व्यक्तिमत्त्वाचे सिद्धांत, प्रकार, प्रक्षेपी व वस्तुनिष्ठ कसोट्या',
      },
      {
        chapterNo: 15,
        title: 'मानसशास्त्र व शिक्षणातील संशोधन व सांख्यिकी',
        subtitle: 'संशोधन पद्धती, वैधता, विश्वसनीयता व केंद्रीय प्रवृत्ती',
      },
      {
        chapterNo: 16,
        title: 'सामाजिक वर्तनाचा मानसशास्त्रीय आधार',
        subtitle: 'सामाजिकीकरण, गट गतीशास्त्र, नेतृत्व व पूर्वग्रह',
      },
      {
        chapterNo: 17,
        title: 'भारतीय शिक्षण प्रणाली : इतिहास व धोरणे',
        subtitle: 'विविध आयोग, RTE २००९, NCF २००५ व राष्ट्रीय धोरणे',
      },
    ],
  },
  {
    id: 'marathi',
    name: 'मराठी भाषा व अध्यापनशास्त्र',
    shortName: 'मराठी भाषा',
    description: 'संपूर्ण मराठी व्याकरण, शब्दसंपत्ती, साहित्य, उतारे व भाषा अध्यापनशास्त्र',
    levels: ['primary', 'secondary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'वर्णमाला, संधी व शब्दांच्या जाती',
        subtitle: 'वर्णविचार, स्वर-व्यंजन, संधी, जोडाक्षरे आणि नाम',
      },
      {
        chapterNo: 2,
        title: 'समास, प्रयोग व अलंकार',
        subtitle: 'समास प्रकार, कर्तरी-कर्मणी-भावे प्रयोग व शब्दार्थालंकार',
      },
      {
        chapterNo: 3,
        title: 'भाषा कौशल्ये व अध्यापनशास्त्र',
        subtitle: 'श्रवण, भाषण, वाचन, लेखन व निदानात्मक चाचणी',
      },
      {
        chapterNo: 4,
        title: 'गद्य उतारा व कविता आकलन (CTET सराव)',
        subtitle: 'अपठित गद्य उतारा, काव्यपंक्ती आकलन व संदर्भाधारित व्याकरण',
      },
      {
        chapterNo: 5,
        title: 'लिंग, वचन, सामान्य रूप व विभक्ती',
        subtitle: 'लिंग नियम, एकवचन-अनेकवचन, सामान्य रूप व ८ विभक्ती कारकार्थ',
      },
      {
        chapterNo: 6,
        title: 'सर्वनाम, विशेषण, क्रियापद व काळ-अर्थ',
        subtitle: 'सर्वनाम प्रकार, विशेषण, क्रियापद प्रकार, १२ काळ, ४ अर्थ व आख्यात',
      },
      {
        chapterNo: 7,
        title: 'अव्यये — क्रियाविशेषण, शब्दयोगी, उभयान्वयी व केवलप्रयोगी',
        subtitle: 'चारही अविकारी जातींचे प्रकार, उपप्रकार व उदाहरणे',
      },
      {
        chapterNo: 8,
        title: 'वाक्यविचार, वाक्य पृथक्करण व वाक्य संश्लेषण',
        subtitle: 'उद्देश-विधेय विभाग, वाक्यांचे प्रकार व वाक्य रूपांतरण',
      },
      {
        chapterNo: 9,
        title: 'शब्दसिद्धी, शब्दशक्ती व विरामचिन्हे',
        subtitle: 'तत्सम-तद्भव-देशी-परभाषीय शब्द, अभिधा-लक्षणा-व्यंजना व ११ विरामचिन्हे',
      },
      {
        chapterNo: 10,
        title: 'समानार्थी व विरुद्धार्थी शब्द',
        subtitle: 'परीक्षाभिमुख समानार्थी शब्दसंग्रह व विरुद्धार्थी शब्दजोड्या',
      },
      {
        chapterNo: 11,
        title: 'वाक्प्रचार, म्हणी, शब्दसमूह व अलंकारिक शब्द',
        subtitle: 'प्रचलित वाक्प्रचार, मराठी म्हणी, शब्दसमूहाबद्दल एक शब्द व अलंकारिक शब्द',
      },
      {
        chapterNo: 12,
        title: 'शुद्धलेखन, साहित्यिक-टोपणनावे व दर्शक शब्द',
        subtitle: 'शुद्ध शब्द संग्रह, लेखक-साहित्य-टोपणनावे आणि ध्वनी-पिल्लू-समूहदर्शक शब्द',
      },
    ],
  },
  {
    id: 'english',
    name: 'इंग्रजी भाषा व अध्यापनशास्त्र',
    shortName: 'इंग्रजी भाषा',
    description: 'English Grammar, Vocabulary, Comprehension & Pedagogy',
    levels: ['primary', 'secondary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'Parts of Speech & Tenses',
        subtitle: 'Nouns, Verbs, Prepositions & Sentence Structure',
      },
      {
        chapterNo: 2,
        title: 'Voice, Narration & Vocabulary',
        subtitle: 'Active-Passive, Direct-Indirect, Idioms & Synonyms',
      },
      {
        chapterNo: 3,
        title: 'Pedagogy of Language Development',
        subtitle: 'LSRW Skills, Remedial Teaching & Approaches',
      },
      {
        chapterNo: 4,
        title: 'Reading Comprehension — Unseen Prose & Poem (CTET Practice)',
        subtitle: 'Unseen Prose Passages, Poetry Extracts & Contextual Grammar',
      },
    ],
  },
  {
    id: 'hindi',
    name: 'हिंदी भाषा व अध्यापनशास्त्र',
    shortName: 'हिंदी भाषा',
    description: 'हिंदी व्याकरण, संधी-समास, शब्दसंपत्ती, साहित्य, उतारे व अध्यापनशास्त्र',
    levels: ['primary', 'secondary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'वर्णमाला, उच्चारण व शब्दभेद',
        subtitle: 'स्वर, व्यंजन, तत्सम-तद्भव, देशज-विदेशज व संकर शब्द',
      },
      {
        chapterNo: 2,
        title: 'संधी, समास, उपसर्ग व प्रत्यय',
        subtitle: 'स्वर-व्यंजन-विसर्ग संधी व समास प्रकार',
      },
      {
        chapterNo: 3,
        title: 'शब्दसंपत्ती — समानार्थी, विरुद्धार्थी व अनेक शब्दांसाठी एक शब्द',
        subtitle: 'पर्यायवाची, विलोम, अनेकार्थी व वाक्प्रचार',
      },
      {
        chapterNo: 4,
        title: 'संज्ञा, सर्वनाम, विशेषण, क्रिया व वाक्यविचार',
        subtitle: 'लिंग, वचन, कारक, वाच्य, विरामचिन्हे व शुद्धलेखन',
      },
      {
        chapterNo: 5,
        title: 'रस, छंद, अलंकार व काव्यसौंदर्य',
        subtitle: 'काव्यरस, दोहा-चौपाई-सोरठा व शब्दालंकार-अर्थालंकार',
      },
      {
        chapterNo: 6,
        title: 'वाक्प्रचार, म्हणी व हिंदी साहित्य परिचय',
        subtitle: 'प्रमुख साहित्यिक, ग्रंथ, पत्रिका व प्रसिद्ध काव्यपंक्ती',
      },
      {
        chapterNo: 7,
        title: 'गद्यांश-पद्यांश आकलन व भाषा अध्यापनशास्त्र',
        subtitle: 'अपठित उतारे, कविता, भाषा कौशल्ये व उपचारात्मक अध्यापन',
      },
    ],
  },
  {
    id: 'maths_p1',
    name: 'गणित (प्राथमिक स्तर - पेपर १)',
    shortName: 'गणित (पेपर १)',
    description: 'संख्याज्ञान, अपूर्णांक, मोजमाप, भूमिती व गणित अध्यापन',
    levels: ['primary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'संख्याज्ञान व मूलभूत क्रिया',
        subtitle: 'स्थानिक किंमत, विभाज्यतेच्या कसोट्या व लसावि-मसावि',
      },
      {
        chapterNo: 2,
        title: 'अपूर्णांक, शेकडेवारी व व्यवहार गणित',
        subtitle: 'नफा-तोटा, सरळव्याज, गुणोत्तर व प्रमाण',
      },
      {
        chapterNo: 3,
        title: 'भूमिती, परिमिती व क्षेत्रफळ',
        subtitle: 'त्रिकोण, चौकोन, वर्तुळ व परिमाणे रूपांतरण',
      },
      {
        chapterNo: 4,
        title: 'मापन, घड्याळ, दिनदर्शिका व आकृतीबंध',
        subtitle: 'लांबी-वजन-धारकता रूपांतरण, घड्याळ, कॅलेंडर व नाणी',
      },
      {
        chapterNo: 5,
        title: 'गणित अध्यापनशास्त्र व सांख्यिकी',
        subtitle: 'अध्यापन पद्धती, निदानात्मक चाचणी, आलेख व मध्य-बहुलक',
      },
    ],
  },
  {
    id: 'evs',
    name: 'परिसर अभ्यास (EVS)',
    shortName: 'परिसर अभ्यास',
    description: 'पर्यावरण, कुटुंब, अन्न-पाणी, महाराष्ट्र भूगोल व नागरी जीवन',
    levels: ['primary'],
    chapters: [
      {
        chapterNo: 1,
        title: 'पर्यावरण, परिसंस्था व सजीव सृष्टी',
        subtitle: 'वनस्पती, प्राणी, अन्नसाखळी व जैवविविधता',
      },
      {
        chapterNo: 2,
        title: 'मानवी शरीर, आरोग्य व पोषण',
        subtitle: 'जीवनसत्त्वे, रोगप्रतिबंध व स्वच्छता',
      },
      {
        chapterNo: 3,
        title: 'महाराष्ट्राचा भूगोल व समाजजीवन',
        subtitle: 'नद्या, किल्ले, पिके, भारत-महाराष्ट्र भूगोल व ग्रामप्रशासन',
      },
      {
        chapterNo: 4,
        title: 'परिसर अभ्यास अध्यापनशास्त्र व पर्यावरण कायदे',
        subtitle: 'NCF २००५, अध्ययन पद्धती, वन्यजीव संरक्षण व पर्यावरण संस्था',
      },
    ],
  },
  {
    id: 'maths_p2',
    name: 'गणित (माध्यमिक स्तर - पेपर २)',
    shortName: 'गणित (पेपर २)',
    description: 'बीजगणित, भूमिती प्रमेये, सांख्यिकी व माध्यमिक गणित अध्यापन',
    levels: ['secondary'],
    streams: ['science_math'],
    chapters: [
      {
        chapterNo: 1,
        title: 'बीजगणित व एकचल समीकरणे',
        subtitle: 'बहुपदी, वर्गसमीकरणे, घातांक व करणी',
      },
      {
        chapterNo: 2,
        title: 'त्रिकोणमिती व प्रगत भूमिती',
        subtitle: 'पायथागोरस प्रमेय, समरूपता व वर्तुळ गुणधर्म',
      },
      {
        chapterNo: 3,
        title: 'सांख्यिकी, संभाव्यता व क्षेत्रमिती',
        subtitle: 'मध्य, मध्यक, बहुलक, पृष्ठफळ व घनफळ',
      },
      {
        chapterNo: 4,
        title: 'व्यावहारिक गणित — गुणोत्तर, व्याज व वेग-काळ',
        subtitle: 'चक्रवाढ व्याज, भागीदारी, काम-काळ व टक्केवारी',
      },
      {
        chapterNo: 5,
        title: 'माध्यमिक गणित अध्यापनशास्त्र',
        subtitle: 'गणिती संप्रेषण, तर्कशक्ती, मूल्यमापन व अध्यापन तत्त्वे',
      },
    ],
  },
  {
    id: 'science',
    name: 'सामान्य विज्ञान (Science)',
    shortName: 'विज्ञान',
    description: 'भौतिकशास्त्र, रसायनशास्त्र, जीवशास्त्र व विज्ञान अध्यापनशास्त्र',
    levels: ['secondary'],
    streams: ['science_math'],
    chapters: [
      {
        chapterNo: 1,
        title: 'भौतिकशास्त्र — बल, गती, ऊर्जा व प्रकाश',
        subtitle: 'न्यूटनचे नियम, विद्युतधारा, चुंबकत्व व ध्वनी',
      },
      {
        chapterNo: 2,
        title: 'रसायनशास्त्र — अणू, मूलद्रव्ये व अभिक्रिया',
        subtitle: 'आम्ल-आम्लारी, आवर्तसारणी व कार्बन संयुगे',
      },
      {
        chapterNo: 3,
        title: 'जीवशास्त्र — पेशी, आनुवंशिकता व मानवी संस्था',
        subtitle: 'प्रकाशसंश्लेषण, श्वसन, रक्ताभिसरण व सूक्ष्मजीव',
      },
    ],
  },
  {
    id: 'social_science',
    name: 'सामाजिक शास्त्रे (इतिहास, भूगोल, नागरिकशास्त्र)',
    shortName: 'सामाजिक शास्त्रे',
    description: 'प्राचीन-आधुनिक इतिहास, भारताचा भूगोल, भारतीय संविधान व अर्थशास्त्र',
    levels: ['secondary'],
    streams: ['social_science'],
    chapters: [
      {
        chapterNo: 1,
        title: 'इतिहास — प्राचीन भारत ते स्वातंत्र्यसंग्राम',
        subtitle: 'सिंधू संस्कृती, छत्रपती शिवाजी महाराज व १८५७ ते १९४७',
      },
      {
        chapterNo: 2,
        title: 'भूगोल — पृथ्वी, हवामान व भारताचे प्राकृतिक विभाग',
        subtitle: 'अक्षांश-रेखांश, मान्सून, मृदा व नदी प्रणाली',
      },
      {
        chapterNo: 3,
        title: 'नागरिकशास्त्र — भारतीय संविधान व शासनव्यवस्था',
        subtitle: 'मूलभूत हक्क, संसद, न्यायपालिका व स्थानिक स्वराज्य संस्था',
      },
    ],
  },
];

export function getSubjectsForUser(level: ExamLevel, stream: SecondaryStream): SubjectDefinition[] {
  return SUBJECTS.filter((sub) => {
    if (!sub.levels.includes(level)) return false;
    if (level === 'secondary' && sub.streams && sub.streams.length > 0) {
      return sub.streams.includes(stream);
    }
    return true;
  });
}

export function getSubjectById(subjectId: SubjectId): SubjectDefinition | undefined {
  return SUBJECTS.find((s) => s.id === subjectId);
}

export function isChapterUnlocked(plan: PlanType, subjectId: SubjectId, chapterNo: number): boolean {
  if (plan === 'paid') return true;
  // Free plan strictly unlocks ONLY Subject 1 ('cdp') and Chapter 1
  return subjectId === 'cdp' && chapterNo === 1;
}

export function isSubjectUnlocked(plan: PlanType, subjectId: SubjectId): boolean {
  if (plan === 'paid') return true;
  return subjectId === 'cdp';
}

export function getLevelLabel(level: ExamLevel): string {
  return level === 'primary' ? 'प्राथमिक स्तर (पेपर १)' : 'माध्यमिक स्तर (पेपर २)';
}

export function getStreamLabel(stream: SecondaryStream): string {
  if (stream === 'science_math') return 'विज्ञान आणि गणित';
  if (stream === 'social_science') return 'सामाजिक शास्त्रे';
  return 'सर्वसाधारण (पेपर १)';
}
