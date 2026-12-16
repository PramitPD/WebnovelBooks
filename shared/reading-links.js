/* Where to read. Official links only. To add one, copy a block, change it, and keep the commas.
   novel: "lotm" | "orv" | "ri"      kind: "Novel" | "Comic"
   price: "free" | "paid" | "mixed" | "unknown"   start: true for one entry per novel, the one a newcomer should open first
   checked: the date somebody last opened the link by hand, or "" if nobody has yet
   The start entry is also where that novel's book goes: clicking the book, its spine or "Start reading" on the home page
   opens this address, and the book's first page says "Now opening" and the name in "where". It must begin with https://
   If you change a start address, change it in index.html as well: the three links per novel and the one in <noscript>
   are for readers without JavaScript and must match. */
window.READING_LINKS = [
  { novel:"lotm", kind:"Novel", label:"The full web novel", where:"Webnovel", url:"https://www.webnovel.com/book/lord-of-mysteries_11022733006234505",
    price:"mixed", cost:"Chapter 1 is free. Later chapters can need coins.", covers:"The whole story, complete.", note:"", start:true, checked:"" },
  { novel:"lotm", kind:"Novel", label:"The print edition", where:"Yen Press", url:"https://yenpress.com/series/lord-of-mysteries",
    price:"paid", cost:"US$20 a volume.", covers:"Four volumes out, the fifth due 9 February 2027.", note:"An edited text. The publisher’s page gives away a later detail.", start:false, checked:"2026-12-15" },
  { novel:"lotm", kind:"Comic", label:"The 2020 comic", where:"Webnovel", url:"https://www.webnovel.com/comic/lord-of-the-mysteries_15896372906358001",
    price:"unknown", cost:"See the site for prices.", covers:"65 chapters, the early story only.", note:"", start:false, checked:"" },
  { novel:"lotm", kind:"Comic", label:"The newer comic", where:"Webnovel", url:"https://www.webnovel.com/comic/lord-of-mysteries_32535186308512101",
    price:"unknown", cost:"See the site for prices.", covers:"Still coming out.", note:"", start:false, checked:"" },
  { novel:"orv", kind:"Novel", label:"The novel, in print, ebook and audio", where:"Ize Press", url:"https://yenpress.com/series/omniscient-reader-s-viewpoint-novel",
    price:"paid", cost:"US$16 in print, US$8.99 as an ebook.", covers:"Five volumes out, a small part of the story. The sixth is due 30 March 2027.", note:"Look for “(novel)” in the title. The comic’s name is nearly the same. Later volumes’ descriptions give away plot.", start:true, checked:"2026-12-15" },
  { novel:"orv", kind:"Comic", label:"The webtoon", where:"WEBTOON", url:"https://www.webtoons.com/en/action/omniscient-reader/list?title_no=2154",
    price:"free", cost:"Free online. Some of the newest episodes come to the app first.", covers:"Still coming out, now in its second season.", note:"", start:false, checked:"2026-12-15" },
  { novel:"orv", kind:"Comic", label:"The webtoon in print", where:"Ize Press", url:"https://yenpress.com/series/omniscient-reader-s-viewpoint",
    price:"paid", cost:"US$20 for volume 12.", covers:"Twelve volumes out.", note:"", start:false, checked:"2026-12-15" },
  { novel:"ri", kind:"Novel", label:"The web novel", where:"Webnovel", url:"https://www.webnovel.com/book/reverend-insanity_7996858406002505",
    price:"mixed", cost:"Chapter 1 is free. Later chapters can need coins.", covers:"Every chapter that exists. The story itself stops before its end.", note:"Use this link. Similarly named uploads on Webnovel appear to come from users.", start:true, checked:"" },
  { novel:"ri", kind:"Comic", label:"The comic", where:"Webnovel", url:"https://www.webnovel.com/comic/reverend-insanity_16914029906866101",
    price:"mixed", cost:"Some chapters are locked.", covers:"91 chapters listed, the opening arc only.", note:"", start:false, checked:"" }
];
