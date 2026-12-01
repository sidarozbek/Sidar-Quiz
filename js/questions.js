// Varsayılan sorular — "The Turkish Economy in the Regulatory State Era (2002–2025)"
// q: soru metni, answers: 4 şık (A,B,C,D sırasıyla),
// correct: doğru şıkkın sırası (0=A, 1=B, 2=C, 3=D), time: süre (saniye, varsayılan 20)
window.DEFAULT_QUESTIONS = [
  { q: "What was the name of the economic program launched in Turkey after the 2001 crisis?",
    answers: ['Economic Stability Package', 'Transition to a Strong Economy Program', 'New Economy Model', 'Medium-Term Growth Plan'],
    correct: 1, time: 20 },

  { q: 'In 2005, Turkey introduced the "New Turkish Lira" by removing how many zeros from its currency?',
    answers: ['Three', 'Four', 'Five', 'Six'],
    correct: 3, time: 20 },

  { q: 'What was a major driver of the large capital inflows into emerging markets like Turkey after 2009?',
    answers: ['Low interest rates and QE in the US and Europe', 'Rising oil prices', 'Turkey joining the eurozone', 'A fixed exchange rate in Turkey'],
    correct: 0, time: 20 },

  { q: 'Why did Turkish companies become vulnerable to currency shocks in the 2010s?',
    answers: ['They kept their savings in gold', 'Much of their debt was in foreign currency', 'They were banned from exporting', 'They borrowed only from the state'],
    correct: 1, time: 20 },

  { q: "The 2018 currency crisis was worsened by a diplomatic dispute with which country?",
    answers: ['Germany', 'Russia', 'United States', 'China'],
    correct: 2, time: 20 },

  { q: "What happened to Turkey's GDP in 2020, the first year of the Covid-19 pandemic?",
    answers: ['It shrank by about 8%', 'It shrank by about 4%', 'It grew by about 2%', 'It grew by about 9%'],
    correct: 2, time: 20 },

  { q: 'What did the "FX-protected deposit" (KKM) scheme introduced in December 2021 offer savers?',
    answers: ['Protection of lira deposits against depreciation', 'Free conversion of lira to euros', 'Tax-free gold accounts', 'Guaranteed loans at 0% interest'],
    correct: 0, time: 20 },

  { q: 'The February 2023 earthquakes were centered in which province?',
    answers: ['Hatay', 'Gaziantep', 'Malatya', 'Kahramanmaraş'],
    correct: 3, time: 20 },

  { q: 'Who was appointed Governor of the Central Bank in June 2023, after the elections?',
    answers: ['Hafize Gaye Erkan', 'Şahap Kavcıoğlu', 'Naci Ağbal', 'Murat Uysal'],
    correct: 0, time: 20 },

  { q: 'In December 2024, the Central Bank made its first rate cut after the tightening cycle. What was the new policy rate?',
    answers: ['50%', '45%', '47.5%', '42.5%'],
    correct: 2, time: 20 },
];
