import type { Language } from './content'

export interface StudyPassage {
  id: string
  source: string
  page: number | null
  text: string
}

const CHUNK_SIZE = 900
const CHUNK_OVERLAP = 120

const stopWords = new Set([
  'about', 'after', 'again', 'also', 'answer', 'because', 'before', 'being', 'between',
  'could', 'does', 'from', 'have', 'into', 'just', 'more', 'most', 'other', 'should',
  'some', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those',
  'what', 'when', 'where', 'which', 'while', 'with', 'would', 'your', 'explain', 'tell',
  'क्यों', 'कैसे', 'क्या', 'किसका', 'किसकी', 'किसके', 'कहाँ', 'बताएं', 'बताइए', 'समझाएं',
  'समझाइए', 'और', 'तथा', 'एक', 'यह', 'वह', 'है', 'हैं', 'था', 'थे', 'की', 'के', 'का',
])

function tokenize(value: string): string[] {
  return value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(
    (token) => token.length > 1 && !stopWords.has(token),
  ) ?? []
}

export function splitIntoPassages(
  source: string,
  text: string,
  page: number | null,
): StudyPassage[] {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return []

  const passages: StudyPassage[] = []
  let start = 0
  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_SIZE, normalized.length)
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf(' ', end)
      if (boundary > start + CHUNK_SIZE * 0.6) end = boundary
    }
    const passage = normalized.slice(start, end).trim()
    if (passage) {
      passages.push({
        id: `${source}-${page ?? 'text'}-${passages.length}`,
        source,
        page,
        text: passage,
      })
    }
    if (end >= normalized.length) break
    start = Math.max(start + 1, end - CHUNK_OVERLAP)
  }
  return passages
}

export function getBuiltInPack(
  questionId: string,
  language: Language,
): StudyPassage[] {
  const packs: Record<string, Record<Language, { name: string; sections: string[] }>> = {
    electricity: {
      en: {
        name: 'SpeakLab · Electricity essentials',
        sections: [
          'In metals, some outer electrons are delocalized: they are not bound to one atom and can move through the solid. A metal also contains a lattice of positive ion cores. The mobile electrons are charge carriers. Without a potential difference there is still random electron motion, but no sustained net current.',
          'A potential difference across a conductor establishes an electric field in the material. The field causes a small average drift of the mobile electrons. Their drift is opposite to the direction of conventional current, which is defined as the direction positive charge would move. Current is the rate of flow of charge, measured in amperes. In a simple ohmic conductor at constant physical conditions, current is proportional to voltage: V = IR.',
          'Metals conduct well because they have many mobile charge carriers. In an insulator, electrons are generally bound to atoms or bonds and few charges are free to move under ordinary conditions. Resistance describes how strongly a component opposes current. For a uniform wire, resistance depends on its material, length, cross-sectional area, and temperature.',
        ],
      },
      hi: {
        name: 'SpeakLab · विद्युत के मूल सिद्धांत',
        sections: [
          'धातुओं में कुछ बाहरी इलेक्ट्रॉन किसी एक परमाणु से बँधे नहीं रहते और पूरे ठोस में चल सकते हैं। धातु में धनात्मक आयन-कोर का जाल भी होता है। ये चलायमान इलेक्ट्रॉन आवेश-वाहक हैं। विभवांतर न होने पर भी इलेक्ट्रॉनों की अनियमित गति होती है, पर निरंतर कुल विद्युत धारा नहीं बहती।',
          'चालक के सिरों पर विभवांतर लगाने से उसके भीतर विद्युत क्षेत्र बनता है। यह क्षेत्र चलायमान इलेक्ट्रॉनों को एक औसत बहाव-वेग देता है। इलेक्ट्रॉनों का बहाव पारंपरिक धारा की दिशा के विपरीत होता है; पारंपरिक धारा की दिशा वह मानी जाती है जिसमें धनात्मक आवेश चलता। विद्युत धारा आवेश के प्रवाह की दर है और इसकी इकाई ऐम्पियर है। स्थिर परिस्थितियों वाले सरल ओमिक चालक में धारा वोल्टेज के समानुपाती होती है: V = IR।',
          'धातुओं में बहुत से चलायमान आवेश-वाहक होते हैं, इसलिए वे अच्छे चालक हैं। कुचालक में इलेक्ट्रॉन सामान्यतः परमाणुओं या बंधों से बँधे रहते हैं और साधारण परिस्थितियों में बहुत कम आवेश स्वतंत्र रूप से चलते हैं। प्रतिरोध बताता है कि कोई घटक धारा का कितना विरोध करता है। एकसमान तार का प्रतिरोध उसके पदार्थ, लंबाई, अनुप्रस्थ क्षेत्रफल और तापमान पर निर्भर करता है।',
        ],
      },
    },
    photosynthesis: {
      en: {
        name: 'SpeakLab · Photosynthesis essentials',
        sections: [
          'Photosynthesis is the process by which plants, algae, and some bacteria convert light energy into chemical energy stored in organic molecules. In plants it mainly takes place in chloroplasts. Chlorophyll and other pigments absorb light. The overall simplified equation is carbon dioxide + water + light energy → glucose + oxygen; the equation is a summary, not a single-step reaction.',
          'In the light-dependent reactions, pigments absorb light energy in the thylakoid membranes of chloroplasts. Water molecules are split; oxygen is released, and energy carriers ATP and NADPH are produced. In the Calvin cycle in the stroma, carbon dioxide is fixed and, using ATP and NADPH, carbon compounds are built that can be used to make sugars. The Calvin cycle does not directly require photons, but it depends on products of the light reactions.',
          'Photosynthesis rate can be limited by light intensity, carbon dioxide concentration, or temperature. These are limiting factors: increasing one factor raises the rate only while another factor is not limiting. Plants use glucose for respiration and as a starting material to build starch, cellulose, and other molecules. Most of the plant’s dry biomass comes from carbon dioxide fixed from the air, not from soil.',
        ],
      },
      hi: {
        name: 'SpeakLab · प्रकाश संश्लेषण के मूल सिद्धांत',
        sections: [
          'प्रकाश संश्लेषण वह प्रक्रिया है जिसमें पौधे, शैवाल और कुछ जीवाणु प्रकाश ऊर्जा को कार्बनिक अणुओं में संचित रासायनिक ऊर्जा में बदलते हैं। पौधों में यह मुख्यतः हरितलवक में होता है। क्लोरोफिल और अन्य वर्णक प्रकाश सोखते हैं। सरल समग्र समीकरण है: कार्बन डाइऑक्साइड + पानी + प्रकाश ऊर्जा → ग्लूकोज़ + ऑक्सीजन। यह समीकरण सारांश है, एक चरण की अभिक्रिया नहीं।',
          'प्रकाश-निर्भर अभिक्रियाओं में हरितलवक की थायलाकोइड झिल्लियों के वर्णक प्रकाश ऊर्जा सोखते हैं। पानी के अणु टूटते हैं और ऑक्सीजन निकलती है; साथ ही ATP और NADPH ऊर्जा-वाहक बनते हैं। स्ट्रोमा में कैल्विन चक्र कार्बन डाइऑक्साइड को स्थिर करता है और ATP तथा NADPH की मदद से ऐसे कार्बन यौगिक बनाता है जिनसे शर्करा बन सकती है। कैल्विन चक्र को सीधे फोटॉन की ज़रूरत नहीं होती, लेकिन यह प्रकाश अभिक्रियाओं के उत्पादों पर निर्भर है।',
          'प्रकाश संश्लेषण की दर प्रकाश की तीव्रता, कार्बन डाइऑक्साइड की सांद्रता या तापमान से सीमित हो सकती है। किसी सीमित कारक को बढ़ाने से दर तभी बढ़ती है जब कोई दूसरा कारक सीमित न हो। पौधे ग्लूकोज़ का उपयोग श्वसन और स्टार्च, सेल्यूलोज़ जैसे अणु बनाने में करते हैं। पौधे के शुष्क जैव-द्रव्य का अधिकांश कार्बन हवा की कार्बन डाइऑक्साइड से आता है, मिट्टी से नहीं।',
        ],
      },
    },
  }

  const pack = packs[questionId]?.[language]
  if (!pack) return []
  return pack.sections.flatMap((section, index) =>
    splitIntoPassages(pack.name, section, index + 1),
  )
}

export function searchStudyPassages(query: string, passages: StudyPassage[]): StudyPassage[] {
  const terms = [...new Set(tokenize(query))]
  if (!terms.length) return []

  const ranked = passages.map((passage, index) => {
    const passageTerms = new Set(tokenize(passage.text))
    const matched = terms.filter((term) => passageTerms.has(term))
    const score = matched.length / terms.length +
      (matched.length ? matched.length / Math.sqrt(passageTerms.size) : 0)
    return { passage, index, score }
  })

  return ranked
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, 4)
    .map(({ passage }) => passage)
}
