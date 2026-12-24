// Written by questions/make.mjs --pin in the kit. What each proof has to say and which files it consists of.
// Nothing here is read from a manifest. A change to this file is reviewed like a change to the page.
export const PINS = {
 "base": [
  [
   "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
   "0-362,364-462,464-835,837-2179"
  ],
  [
   "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
   "920-1692"
  ]
 ],
 "origin": {
  "checker": {
   "sha256": "d034721eb63028dd8763e24fb2cfdc75065690376aa957839ddc1d626b606fb2",
   "bytes": 871594,
   "repository": "https://github.com/ammkrn/nanoda_lib",
   "commit": "7aa17cf6d5aca6a298db935f5a317076db2d1e25",
   "version": "0.4.33",
   "license": "Apache-2.0",
   "adaptation": "PerpUp browser adaptation",
   "compiler": "rustc 1.90.0",
   "compilerCommit": "1159e78c4747b02ef996e55082b704c09b970588",
   "links": [
    {
     "title": "nanoda, the original checker, without PerpUp's adaptation",
     "url": "https://github.com/ammkrn/nanoda_lib/tree/7aa17cf6d5aca6a298db935f5a317076db2d1e25",
     "public": true
    },
    {
     "title": "PerpUp's adaptation of nanoda, source not published",
     "url": null,
     "public": false
    }
   ]
  },
  "known": {
   "sha256": "28ec19fcbd1a687236ad474eec78574b5ae678ca7b8c057e573abc1b5d39f8e8",
   "bytes": 3160,
   "links": []
  },
  "library": {
   "lean": "4.36.0",
   "leanCommit": "611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9",
   "leanSvmCommit": "82b05a6123e7655fecdeae77a544747364f3cfad",
   "links": [
    {
     "title": "Lean 4.36.0",
     "url": "https://github.com/leanprover/lean4/releases/tag/v4.36.0",
     "public": true
    },
    {
     "title": "lean-svm",
     "url": "https://github.com/aeyakovenko/lean-svm/tree/82b05a6123e7655fecdeae77a544747364f3cfad",
     "public": true
    }
   ]
  },
  "proof": {
   "lean": "4.36.0",
   "leanCommit": "611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9",
   "repository": "https://github.com/ganjathang/perpup-protocol",
   "commit": null,
   "public": false,
   "provenRevision": "392babae2288043f95161fb702afa4442b7697ad",
   "leanSvmCommit": "82b05a6123e7655fecdeae77a544747364f3cfad",
   "percolatorCommit": "6655750bab025f10365ccdbc0953364709e09d12",
   "upstream": [
    {
     "title": "percolator-lean",
     "url": "https://github.com/aeyakovenko/percolator-lean/tree/6655750bab025f10365ccdbc0953364709e09d12",
     "public": true
    },
    {
     "title": "lean-svm",
     "url": "https://github.com/aeyakovenko/lean-svm/tree/82b05a6123e7655fecdeae77a544747364f3cfad",
     "public": true
    }
   ]
  }
 },
 "entries": {
  "sale": {
   "theorem": "PerpUpG0003.CurveHandlers.sell_runs",
   "statement": "952465599b76579cc9720e0a9f8f45cd2d8c34b9739694818df41e27a76f7197",
   "links": [
    {
     "title": "CurveHandlers.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a3d762c8d5d85202c50752ba9c92820298aa0cedfda90b0fd4905db7a6771e01",
     "1309-1879"
    ],
    [
     "ebe975be4b3ec7339982f41e37f32f75a2baf1add907cb9a32d50e40144605d6",
     "1530-1899"
    ],
    [
     "0baa09267eb961f0d8f574e9044bf84922939f812e86ecb4e8b331ccda1d5661",
     "1309-1644"
    ],
    [
     "9512207466e1fcf385c4f99c70b102415c340ae2f4d21766aea68d8f7aecc0a1",
     "1547-1713"
    ]
   ]
  },
  "price": {
   "theorem": "PerpUpG0003.LpFreshness.executeLpRequest_current",
   "statement": "c8f4d772d056f2bdea0f5c7725a4682a3c787d9b267e44b1baaf77d7d67b6ef1",
   "links": [
    {
     "title": "LpFreshness.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a4dcb976093ae7862acfafdc7b183e144a1279827bf88f506adde3164830d0a2",
     "1288-2018"
    ],
    [
     "b08471a4d4c54b762e8f65d7bcc1181b9258151a65a2800299411f449ab04485",
     "1592-1718"
    ]
   ]
  },
  "collect": {
   "theorem": "PerpUpG0003.LpDistinct.collect_request_owner",
   "statement": "bb31d7e8411640deace95ce116af60222b38d7c53ba0aa899e4330e5f1e9008a",
   "links": [
    {
     "title": "LpDistinct.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "d2e43b87eb2df8f8b14abdf8a2bf7ed525dabc26fd93b016bc5d1d4f71db5d3a",
     "1204-1784"
    ],
    [
     "9cb09d1a18341c22007f06b2044531520684e0aa2a17a2287a549217d2d732e8",
     "1289-1564"
    ],
    [
     "48cd68b8bffa96f86869f52d57008df50f7d31955219c573bfa760befc049aff",
     "1373-1489"
    ]
   ]
  },
  "q1": {
   "theorem": "PerpUpG0003.CurveHandlers.sell_runs",
   "statement": "952465599b76579cc9720e0a9f8f45cd2d8c34b9739694818df41e27a76f7197",
   "also": {
    "PerpUpG0003.CurveHandlers.buy_runs": "9267fc02ad44fd190ade5570f0d558a97a519b41b37828ae1b47078cfad41e2d",
    "PerpUpG0003.CurveHandlers.reopen_runs": "313bceeb23796a4c82a2bceccd4508a9b912be39c4efd04fbc93fdc755724194",
    "PerpUpG0003.CurveHandlers.reset_runs": "090f7a1105ed862ee2b296ca5c9b604ee084eac78a9c94555f9c337f54d9afef",
    "PerpUpG0003.CurveHandlers.sweep_runs": "a163bb2144d1d62420d527eba43753d238b27a6d354618c048cee63f57cedce5",
    "PerpUpG0003.LpPool.withdraw_runs": "e6fc73097615ac60917f5cd846bab2d54157ed5e91aa6fb38de5c84a6a54b634",
    "PerpUpG0003.LpPool.move_runs": "c892e9fc2ad38e665ac2254d356c4fc19a0e1e48f56ff9d2a3bfee9c00e85008"
   },
   "links": [
    {
     "title": "CurveHandlers.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpPool.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a3d762c8d5d85202c50752ba9c92820298aa0cedfda90b0fd4905db7a6771e01",
     "1309-1879"
    ],
    [
     "ebe975be4b3ec7339982f41e37f32f75a2baf1add907cb9a32d50e40144605d6",
     "1530-1899"
    ],
    [
     "0baa09267eb961f0d8f574e9044bf84922939f812e86ecb4e8b331ccda1d5661",
     "1309-1644"
    ],
    [
     "6d2e6bf47059ca8890bc3462250824701c4a7c844a89f4802337160ba841ce9d",
     "1611-1878"
    ],
    [
     "8526e54cc94e4a68350a5bcd55c26d2378782a3162799f5cf74f21cab845cd86",
     "1357-1550"
    ],
    [
     "e4196accd927a1510c5f73d2f2202d916fb4e4ae9b16e8c5a1adaeebea2fe7b2",
     "1266-1303"
    ],
    [
     "1921648f1528755516cb9c2aa28640d6de9818f68b31570033278a5555d3391c",
     "470"
    ],
    [
     "3b912cc935cebf83cf17cf4348bec60f153d1ff040a1a573591f5fa8b4938571",
     "1580-1803"
    ],
    [
     "1791c40628e5aefa68c92c41076594b518f3f28ea1ddc5183ee7fe20c2c9d590",
     "1447-1652"
    ]
   ]
  },
  "q2": {
   "theorem": "PerpUpG0003.LpHandlers.collect_request",
   "statement": "271d53391f3ca3192b4ae6da32d90978104e70a0559696a390b46fce4deb3ce2",
   "also": {
    "PerpUpG0003.LpDistinct.collect_request_owner": "bb31d7e8411640deace95ce116af60222b38d7c53ba0aa899e4330e5f1e9008a",
    "PerpUpG0003.LpLots.collect_locked": "d9ff544c8051d8380e3d1132f574f4a6dd7e0a8f1099116116f15dcd363f3672",
    "PerpUpG0003.LpReturn.cancel_request": "6676e274127dc36ff20a9f36a474eccb78acc5f0f8028498f920af77fec2781c",
    "PerpUpG0003.LpExits.redeem_resolved": "0bb179c14bcafe1d0c91e6f9d13c5b532c31e2db83d509f746080d9deaefebb6",
    "PerpUpG0003.LpOwner.execute_redemption_owner": "3c73f0bc8205cb3a724c5fb70ab67edc5204637fc8d925b106cdc3e2101e2077"
   },
   "links": [
    {
     "title": "LpHandlers.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpDistinct.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpLots.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpReturn.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpExits.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpOwner.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "faeb84f57a8205c6b1a5af24c48de7e02646a6cd83fce56b1702ee7705b672be",
     "1204-1781"
    ],
    [
     "14e485abf3a80677710beec43ed9d89acdf0809ddae49090eb1d4548d8df89f0",
     "1289-1564"
    ],
    [
     "0574e68081bd94e6385cd91501def7c2d78c02f9db3fea5d5e217cde132b16ae",
     "1460-1900"
    ],
    [
     "49bec3bd5686e5675bdb2f43491723be87eb4f8054c878459c8d3e647a33d6f6",
     "1346-1544"
    ],
    [
     "9fa6dbd880036631e301a0bfad5a1e9e82c5184425a04616d87a4fee0e93f37e",
     "470"
    ],
    [
     "51eb231e3daa064e0ba56f817784e0d5f7880ba0d0292562f0b3208749f0def9",
     "1623-2060"
    ],
    [
     "9c2b91ab44222f84ccc19473ba9335144e6de4dbe1ac9c792e143e63483cbb54",
     "1447-1684"
    ],
    [
     "9da9d2421461fe9d7cbcf8a699b872237a37f5fc86a17d5027c0e4594beebce5",
     "1679-1957"
    ],
    [
     "ae1add928bb0e63151023fe46002059bbddca4903a1ba968933cdb2c25c9e4dd",
     "1658-2123"
    ],
    [
     "0f9616f218f7901ae538a2fd03f0acfd1f718bb8df310d562e53c8ea7f93681c",
     "1849-2083"
    ],
    [
     "4572c81a1a66fcf23be30c5d810ea318453e55fedb26f2b1aac1e58d344fca19",
     "1867-2070"
    ],
    [
     "cfa3354941b7a357b0e04bcb3763f71ff3a80ed50daf44b916feaf6684143ac4",
     "1600-1805"
    ],
    [
     "b4373b132adc907c1d2415b85b3aba1c33771701c77c531ab9fcc9ad34a17b52",
     "1867-2006"
    ]
   ]
  },
  "q3": {
   "theorem": "PerpUpG0003.CurveHandlers.sell_runs",
   "statement": "952465599b76579cc9720e0a9f8f45cd2d8c34b9739694818df41e27a76f7197",
   "also": {
    "PerpUpG0003.CurveHandlers.buy_runs": "9267fc02ad44fd190ade5570f0d558a97a519b41b37828ae1b47078cfad41e2d",
    "PerpUpG0003.LpRunning.execute_deposit": "79aa354d539ed828ec91349182969747c52e7807c8bca0d7afe347247c760a74",
    "PerpUpG0003.LpRunning.execute_redemption": "8a47d33ad158eac8b516237aeed8dc02662b3144cc3cf38a07101d320351add8",
    "PerpUpG0003.LpRunning.deposit_no_dilution": "425abfaf78e57f0a738a24f524d6520af8c557d8e9fdc2171adb8d00209298b3",
    "PerpUpG0003.LpModel.executed_redemption": "911bc8cfd47b2bcd55b2b59def6b795a72f8b29e0b82b7463ae46dc6a888e8d5"
   },
   "links": [
    {
     "title": "CurveHandlers.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpDeposit.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpRunning.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpModel.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a3d762c8d5d85202c50752ba9c92820298aa0cedfda90b0fd4905db7a6771e01",
     "1309-1879"
    ],
    [
     "ebe975be4b3ec7339982f41e37f32f75a2baf1add907cb9a32d50e40144605d6",
     "1530-1899"
    ],
    [
     "0baa09267eb961f0d8f574e9044bf84922939f812e86ecb4e8b331ccda1d5661",
     "1309-1644"
    ],
    [
     "6d2e6bf47059ca8890bc3462250824701c4a7c844a89f4802337160ba841ce9d",
     "1611-1878"
    ],
    [
     "8526e54cc94e4a68350a5bcd55c26d2378782a3162799f5cf74f21cab845cd86",
     "1357-1550"
    ],
    [
     "e4196accd927a1510c5f73d2f2202d916fb4e4ae9b16e8c5a1adaeebea2fe7b2",
     "1266-1303"
    ],
    [
     "1921648f1528755516cb9c2aa28640d6de9818f68b31570033278a5555d3391c",
     "470"
    ],
    [
     "5381c6048fef52149ef60e552d4737853e83cef4dbfa81b94102b4e9b6216409",
     "1625-2232"
    ],
    [
     "2f304e6df8bf152003f9af49f9f923353ab468a6b2bdd74d5a530f1d225ce9c5",
     "1435-1615"
    ],
    [
     "cdf88dc5998c67b0a82bb7169563b7b60ed4fc66328fa8845b6ea7f1df9f25a1",
     "1497-1692"
    ],
    [
     "a82e2d8db62c325acf863a090d55bcd974000f44ab7e2f3321bd72e6dfe7c3f2",
     "1420-1797"
    ],
    [
     "fab63b7f14334c34ccd82f1085b56e9f8e1eb351510486665dc2508bb41955c7",
     "1882-2056"
    ],
    [
     "2f67daefa546b638d2749016a6f1495340d54d85cf8d7e8ba1c7792b5eed2577",
     "1639-1856"
    ],
    [
     "20377e2c0c516207a92c6236d7062a3ea084ed855006313c5b7883bb380108cd",
     "1747-2010"
    ],
    [
     "275ccb22ac895f03e932a26fddacf4aa3a44ba837d0db23c01c98beb8ca8a66b",
     "1693-1868"
    ],
    [
     "ea4b87b0aba039402e87ffe997a73923c772f4b41cf364e02be8d284c03c9fdc",
     "1719-1766"
    ]
   ]
  },
  "q4": {
   "theorem": "PerpUpG0003.LpFreshness.executeLpRequest_current",
   "statement": "c8f4d772d056f2bdea0f5c7725a4682a3c787d9b267e44b1baaf77d7d67b6ef1",
   "also": {
    "PerpUpG0003.VerifierFreshness.assertGraduation_fresh": "991c0285e89e2f9359ce45d5fe98d110810c8a0336e1a47be1c3137b7636380a",
    "PerpUpG0003.FeedHandlers.observe_writes": "04d690281dc1e6494949a690ab4d547d91ff0f2c601a0c7d143f1297b1ac7eec",
    "PerpUpG0003.FeedHandlers.aggregate_accepts": "1d42cea6c9e498a79aef028ac03bca7a7ce30715538043e5f2ae5b77d71c7655",
    "PerpUpG0003.FeedHandlers.accepted_two_signers": "422d90de563eff37528d3bc244f80c5482d1296d8a047f8f1007ad4ae9a3985e",
    "PerpUpG0003.FeedHandlers.publish_shows": "15dd30e929a0379c9036054dbb57c699d62aab27cc7282fa502a725ce2f19093"
   },
   "links": [
    {
     "title": "LpFreshness.lean",
     "url": null,
     "public": false
    },
    {
     "title": "VerifierFreshness.lean",
     "url": null,
     "public": false
    },
    {
     "title": "FeedObserve.lean",
     "url": null,
     "public": false
    },
    {
     "title": "FeedHandlers.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a4dcb976093ae7862acfafdc7b183e144a1279827bf88f506adde3164830d0a2",
     "1288-2018"
    ],
    [
     "06c27a61669f3677021fda4aa67d194406dd75c488d36fbcd9050bd0d48c44ea",
     "1690-2445"
    ],
    [
     "ac8863e5e845db8d62fd528386ecfa9a0c52901d566e5788c0a2f42ef64f75e6",
     "1839-2149"
    ],
    [
     "06944a719ed24ad588e1d55116e8ea30c1fe0e02b52b2066145d09a2bcfe2951",
     "1094-1248"
    ],
    [
     "b8b2cd59ab0e6fefb94c9c47817b9483617243dbe7f9479f60267fa4bf69f77b",
     "470"
    ],
    [
     "fb86611176b0faa02a47e9949be980b709b104f49a91c92a4a76a8a12d249116",
     "1321-1606"
    ],
    [
     "6171d3e6996737b7f2b0c0a86ea554815ed858ccb876ab3c2630f2e50cf686f3",
     "1620-1923"
    ],
    [
     "28529b5986cb0f7fb3269753164df67df078a305897238363bce8e08c2f1d35e",
     "1172-1527"
    ],
    [
     "246d9466e734240418ba1422d559a9e4f93f4237173913570c6590bc95668588",
     "1321-1469"
    ],
    [
     "de04a13a90e95033dc86f585a0e5742ed97d50a315fc66589a97d84277831008",
     "1240-1430"
    ],
    [
     "30742d021d4e84dcc194376d82c3cbc3babef6273486db7aa82578705005a5cb",
     "1424-1529"
    ]
   ]
  },
  "q5": {
   "theorem": "PerpUpG0003.LpCancel.cancel_eligible",
   "statement": "0c28949ffcc3ffdb70d08ad95fc0c71432edbec877e10d12626d6eb81d726c5c",
   "also": {
    "PerpUpG0003.LpCancel.cancel_whole": "f18b0ed8e4a270487cbee2dd79d7859ffe184354d7d336c36afa211a1c8e48fe",
    "PerpUpG0003.LpCancel.cancel_then_collect": "07af093b23139d2d1a673570ecc8f3b576ef4d41758a0be8cd8b80820ec46297",
    "PerpUpG0003.LpCancel.cancel_once": "f837121ec67f34b366a35bcbb57fef8d0bbc826793e7b4b3818eef1d34e5793b"
   },
   "links": [
    {
     "title": "LpCancel.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "74edc616f54ca478cb341358da69233b679c43bba6987f18a0169282f3f9fbb1",
     "1213-1796"
    ],
    [
     "242a91c3811400031963ec5531fdddbbfbb194c70e65e4df8bb37d2bfebf79cb",
     "1128-1237"
    ],
    [
     "34efac9fd2943f534b901c1b69fbb162310a02695a7b2b2fe9626b843189a1df",
     "470"
    ],
    [
     "166b86de4726f872985ccf003cabf8643fba01b834792a3a2a0f7b7508b855f8",
     "1545-1844"
    ],
    [
     "8d11e862e7e97b3fcfcd2a5c5ad4b886b9013921e1472751f379d6dd36a9e26c",
     "1329-1594"
    ],
    [
     "124b952b5534bab0b951a2fe5609b5b762505921e8d832872cba89fe56253fc9",
     "1555-1792"
    ],
    [
     "4776630d0f482931a8204187cf51c8888729a8cef02b1e6406e0cd8ada4dac20",
     "1566-1827"
    ],
    [
     "862aca7d065a41fd38472ef9c3277ae08f04bd0f309552da50bdd8e3ffee765f",
     "1292-1299"
    ]
   ]
  },
  "q6": {
   "theorem": "PerpUpG0003.LpReach.reached_follows",
   "statement": "e18e7830146ce52ca0eb084d537b5885bc659e289adc7d7913da79de455bddc1",
   "also": {
    "PerpUpG0003.LpReach.holders_covered": "40b0d5ecc90f6256ab40a13cd5dba3b3471e3b06744e81194bf24eb02a465876",
    "PerpUpG0003.LpReach.unpaid_is": "52bac44b706e050b3adf991c3781065df86fba993fe8ce3596b9d4d90b887526",
    "PerpUpG0003.LpReach.collected_le": "52edf78d702b84a7fa6059a7aacd8bc9e8d7c07592473e728fd6ca71054c27eb",
    "PerpUpG0003.LpReach.lots_apart": "90c10974923d01404cc4d9825a80ff64fff4b9e9751da2276785284fd1bbdfe9",
    "PerpUpG0003.LpRequests.settle_locked": "df2c33c3f207c183d9c8d70d6fd3e4e2f24b76fbdcbd2efd7eb1b88002baf9c8",
    "PerpUpG0003.LpDrawn.collect_drawn": "592c29446bc4d17c9b4d9381dd36c21bc3e6098a8e6738380e3a30600ac7b594",
    "PerpUpG0003.LpDrawn.collected_once": "85cda30932dfc7acf21938eaf11b00ad50a5ab2a93ad78fa712c125b720a92e5"
   },
   "links": [
    {
     "title": "LpReach.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpSettleLocked.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpDrawn.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "f1f82e8a82885a5441f43587d24ac7db4218756fc5ef6f08e33d0d7134c88a12",
     "1328-2313"
    ],
    [
     "5c8ce0a6726e49a66c521a9e089027738a2ad140ab0366a1454711a7850d0433",
     "1451-1765"
    ],
    [
     "bce509086ff79cbb97306364d367895d325a507d96dd683ef6d51825467d33af",
     "1269-1595"
    ],
    [
     "3600c080e23e0a57d08172a8bce66349301656a04284ce02dc0873914c409b95",
     "1541-1748"
    ],
    [
     "5523b95c0d193f69709c56053116bc6b177b4ec19c31ab617f65306602743993",
     "470"
    ],
    [
     "64bf42c4ef20953a945c59291af2e0dc9f96fcd41ff13e9ba0482229d6ce9b90",
     "1645-1874"
    ],
    [
     "0ec97b590f5d1476af18861377b2e9a641be673d01d316c5717a6a262b397360",
     "1360-1596"
    ],
    [
     "640ec2cd15c0df983e0f1c4b7114725cf31f27b232e999e9bfb0bf2782000c5a",
     "1531-1864"
    ],
    [
     "f5c9357bf35b77d85ef56af3a82f2fe228d65e4b82e92a4cb79bf90229b3cd66",
     "2162-2537"
    ],
    [
     "c2306c1eecb0e43e23dba2000a26f10296e993aaaee539f68d425ce046a81269",
     "1370-1624"
    ],
    [
     "1f3fd01023c798886b64850ef5aae1ed320335e488ef7c1d27d1fae4f9ce60ed",
     "1451-1701"
    ],
    [
     "c4402f724391b0b4c1ea9a7fc6884f52b2536b9becaae2a9b62780fa1a722921",
     "2018-2304"
    ]
   ]
  },
  "q7": {
   "theorem": "PerpUpG0003.LpRequests.settle_locked",
   "statement": "df2c33c3f207c183d9c8d70d6fd3e4e2f24b76fbdcbd2efd7eb1b88002baf9c8",
   "also": {
    "PerpUpG0003.LpReach.holders_covered": "40b0d5ecc90f6256ab40a13cd5dba3b3471e3b06744e81194bf24eb02a465876",
    "PerpUpG0003.LpClosure.last_holder": "c334a4f9f5418839d184b4de8f10a7654769cb3ea19acfdbf9efaab7e121408c",
    "PerpUpG0003.LpHandlers.collect_request": "271d53391f3ca3192b4ae6da32d90978104e70a0559696a390b46fce4deb3ce2"
   },
   "links": [
    {
     "title": "LpSettleLocked.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpReach.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpClosure.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpHandlers.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "fc1bbc0f714f28c42700bae816c918528d5d5af395229ca056d8adc6d040381c",
     "1263-1992"
    ],
    [
     "11ea7561f6850402b7a96ab9867dbebcd68ca98b487458df187484584b5bb18d",
     "1381-1717"
    ],
    [
     "e2ae06bc2150016fffc6c909fb9c5ecc801093d6fa16a018058c4815ed51a25d",
     "1364-1677"
    ],
    [
     "62a00b289716307dc44981b8ab9f94d581454172287c2d9094563ee2df34523e",
     "1509-1606"
    ],
    [
     "eada8988f52dbde001604ca71df7910b81f617a5fe35896f0743ad69fcfd4170",
     "470"
    ],
    [
     "eb9698d16f6c9e1dbb07f8ed6ca9e2545e901a22cf263455a30ec7f1efded018",
     "1647-1880"
    ],
    [
     "d2e4ae5a00ec7fd9f65d23040c5ee74e897842fd7546191cd9a9ffa51e1ec3e9",
     "1342-1584"
    ],
    [
     "9593a00d332d6e1dfa9e193142d9b3adbc96eee12d1ca7ebfc867c5dee8693c1",
     "1571-1939"
    ],
    [
     "ec8bdc4238c6a87e2e7271399cc118ae0d42e4309cf9e3eeb883eab8e241e76d",
     "2128-2571"
    ],
    [
     "c8b0318b914f4d9b531af27e95adb371000701280055f164922c6db251401ed1",
     "1377-1648"
    ],
    [
     "783d1f93853bf124340956aa48ea961253e2856f82b3ebb8e6c88958c3dbcb7d",
     "1309-1355"
    ]
   ]
  },
  "q8": {
   "theorem": "PerpUpG0003.Trader.bankruptcy_takes_free_balance_and_one_position",
   "statement": "ee052a5e375a7358f0ecc2e2f466fc8da5d71528abfa26d5e2aa0ec38b91fe95",
   "also": {
    "PerpUpG0003.Trader.takeover_touches_one_position": "c3c8b21ede2b2889f9fe6d545cde62e7c1f6905fa3e3c328e5ecf19623cc18f0",
    "PerpUpG0003.Trader.loss_split": "6a82c3c8a2cc2cff156f88f0888d66b18b1fb813486308789870182a697b3b27",
    "PerpUpG0003.Trader.claim_credits_the_funded_share": "24d00da218ec561370039854c72ea407d2faef2c90dfb73bf29543fefb43c0a9",
    "PerpUpG0003.Trader.claim_after_resolution": "38b350c4c0cabbbdb30159ef9290da7b2c33fea51d5d17cc084d8a73206b2eca"
   },
   "workers": 2,
   "links": [
    {
     "title": "TraderFacts.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "8c7aa7cb827e5ec50ecce1147a17ed48b28a809c81dabde1ba800674beb2b12e",
     "1536-2355"
    ],
    [
     "d1acd397a4d116f11fdd46d4e733d2836f5295d50af2b122f67d102a4af380ec",
     "1593-2465"
    ],
    [
     "ac6d98ce33536d243be194468f639a53c704256f336192feb73565e1ad8ba66a",
     "2594-3360"
    ],
    [
     "ef497fa0f2330cfba9e10ff6d9a3609361859a9639df3bb4d2b0d8edc801a607",
     "3083-3666"
    ],
    [
     "4083b6a28fada77da7395df2896b10e4fe1b38327374b745160ae114b5b49346",
     "1717-1775"
    ],
    [
     "fe5727cd5a19a298c7176c3ed1b9afeac38c5b18c636b7c61b7221b7f6202790",
     "1572-1824"
    ],
    [
     "52d9c98b1f11e10459bb93add66de74e3d15d7d4b2d145151263de9e02dc4bee",
     "1914-1997"
    ],
    [
     "431df8026904b18e904af3daa7e5775de32869119eecc603efd6c3d5b144233f",
     "1411-2194"
    ],
    [
     "30e931a9a2c919e5781e70752dbe77be26b0a5c68aa659e650184beef91b0220",
     "2439-3195"
    ],
    [
     "0701e7e0079c5ab22b00565d3c6184b87b5ded1bedc0f3e9e2a34fd8f72e8706",
     "1946-2212"
    ],
    [
     "25be9ef875039790cecdbb8110cfd108cdb5c6e43ab8512d16b0ce18bd2055cd",
     "2006-2200"
    ],
    [
     "05510cb872b327c573f8babb25d937d41e187f46b4adce209d6445f04527ee74",
     "1921-2058"
    ],
    [
     "dde511260b4ecfba7bbd03fa4980e8324c891e8a601df7fe9a9b361a10e56c72",
     "1810-1889"
    ],
    [
     "6d2ece7626047b62889c6de75287b5034d509ed1affe8c20e1cd6e2987467ab9",
     "1330-1401"
    ],
    [
     "ea70f7f38749e1a25d1a08643b5afe6300ca373ce91aa08796871ac31374b986",
     "1361-1421"
    ],
    [
     "fdfbd47075ba45710bc82bb106e62fdf731793624fbc45615624f11764c53aa6",
     "1071-1112"
    ],
    [
     "0544e8cf3aabf9689bde34bbb3fcd543709ebad053002a15d4706a368d42ed30",
     "1133-1190"
    ],
    [
     "0d9a1477e080518283ee327c486eb0cdbcd7b31b4c50bee6d4e9dff558ba2fe8",
     "2269-2426"
    ],
    [
     "10b6fe1aff81dd8eb268f56e8c6ba7f5be1a033a4b9ceac15713dca3ca2f3ecb",
     "1655-1664"
    ],
    [
     "a1962f81f02a4a53814f30e751c9445a26174148fe981555bd39f0834764061d",
     "1190-1191"
    ],
    [
     "cc6c3bb9d7fe845e14654cc08a7fd7d40174ce7e834a19a0b143ccebd20c2a58",
     "2251-2345"
    ],
    [
     "f9f3aef81b906acd011558ebe4306a6ff68032ebbe137cefb9bf91d6d6952b23",
     "2107-2298"
    ],
    [
     "5428b3451e74affea24f40bb59ec256a11f300d1cc52f699c3554bbfde7de06d",
     "1641-1854"
    ],
    [
     "996404e11b62bbb4d2b5cf2f29ef30d660ece8291347b6d5648e1c58a0c724c7",
     "1887-2116"
    ],
    [
     "51ea27f42407d2d4e005ed0b2f7baf4af776d9e5abde4cf6cd67b891ede3a091",
     "1137-1384"
    ],
    [
     "cb80d8f008a9fa125889859347ef100c702fb8de4c90e4226195da9c0f3f1ce6",
     "1339-1396"
    ],
    [
     "afbca2ca5b86d8be94d002649d9be802f747292b59f09019aa87dc6d1cf9d342",
     "1246-1351"
    ],
    [
     "4946f8c02c28dca55f969b05091d976aef79629d522ec7a80938ffd42230ae4f",
     "1376-1583"
    ],
    [
     "7592fd187d1ceef4b0f6143a11190ddba84e98b556baa4880e6c2b8c378fea4f",
     "1172-1304"
    ],
    [
     "804a7e8c81b325cd430193a80f95dd3e24459b0a0038514e67fa22f57a33e3eb",
     "1433-1613"
    ],
    [
     "185a755a25a6ca48af10878ea9f7702513b0cbbf8a7504f3df1e5c6e7241381c",
     "1773-2116"
    ],
    [
     "21762c7c300e3edc1251d7212c807ced6053d52e68f7b573a6727a6145092308",
     "1688-1970"
    ],
    [
     "87aabb28a150922fb8d2c66f5658498db7801506df136bf4eac2714f65f34b95",
     "2225-2275"
    ],
    [
     "52edacffc2dcfd5a6cb65d85f2d308dd4cdaf7fcdcfc5888592bb56a62d0fb20",
     "1931-2119"
    ],
    [
     "6399b6a4d1e20c503c809d8b4dbd81824285eff2063579705b68e4bf896d30db",
     "2061-2371"
    ],
    [
     "58cbabe2482149af17053583d90030208b58f99f95f73b4a9fe5af6e51972a62",
     "3191-3343"
    ],
    [
     "c7c21d312fe5e2b13ac82352ed47177bddbb08aadd0d681c1acd9a4ee9be4a79",
     "1427-1596"
    ],
    [
     "b5bb2a39555fd968d70a50a048fc2be7e993fe89d44288beeba5d4ca3f076310",
     "1943-1990"
    ],
    [
     "22406bd78838c413392fd7909577d69423378a15259a2114c553513d4f0a67cc",
     "3150-3193"
    ],
    [
     "26f7598011a9829f36a394bb8efc5a3795b55a76484bfa614998ee75856653e0",
     "2083-2320"
    ],
    [
     "43ca7501a45656aa64622d1608e1ec79f834dbdc6a4a2caf0579f443aec5a2c2",
     "1116-1155"
    ],
    [
     "0a56b7fd94f54a56130df099ee1d1bbdd68043e05578be54481a7042ef4f239d",
     "3013-3082"
    ],
    [
     "77cec47b9f38fa19c719b56464d7530e2f7af0da7504b7352c8bd26b31b8726d",
     "2993-3252"
    ],
    [
     "00174c66870e72a73137193eb961eb892640645ac9ab8bf8880517037bc0f102",
     "3053-3291"
    ],
    [
     "d59e92de5b3f8cde7408056a3674db954054bf16b33dcd1f18ea773eabff6640",
     "1195-1257"
    ],
    [
     "80f6f677a4db8f216ae1e8ca7a3a33ce5caf8d6f6b9cbcda38a8b37175730dd5",
     "2975-2980"
    ]
   ]
  },
  "q9": {
   "theorem": "PerpUpG0003.Trader.healthy_single_position_is_refused",
   "statement": "c442f97a851eca132e90d287ca010cdad9cff986bf329e553512d60633b6f488",
   "also": {
    "PerpUpG0003.Trader.maintenance_margin_R1": "1225ac4e0cf11529aaf69067f26ca1c964fdd0aa6ed211c357b74a631b94f064",
    "PerpUpG0003.Trader.stale_price_is_refused": "1a356a88da2e7e94f48e75c68b4563d18af4e7c38467bd4498d1d4b4daf58125"
   },
   "workers": 2,
   "links": [
    {
     "title": "TraderFacts.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "38c024a4eecdedd3dc79a62667ae47060680d64b270369f85cfed655f790989e",
     "1506-2527"
    ],
    [
     "93380284a5afed0958b4978ca3176405b6a6a62aa02f854d125ec46357890222",
     "1690-2173"
    ],
    [
     "46219f65923ccbf045b2ccf33145b7b5bd7bd7c53b9306631f1771ac3eed3242",
     "2246-3223"
    ],
    [
     "9b4a6f4ea40e33dc9838334ad2b997d5bf583ace5796d99f5b8a866c90b5fb7c",
     "3108-3615"
    ],
    [
     "32883b6da90f323a82efe74f14802837f9a608af36e421b08b9a2f80c27b7162",
     "1717-1775"
    ],
    [
     "8849822dce41bb2fb491ab82444caef2534a96524f7f14660a651f45f2ccdff8",
     "1571-1824"
    ],
    [
     "8c274a15a3ceeb14bdc2f642327e6a9496128ffe7a38fc0e09ef612d2e230938",
     "1914-1997"
    ],
    [
     "a9675c3e086289d7ed66357919b400afa07edd5080c58adc52ab43189d6e0e0d",
     "1411-2197"
    ],
    [
     "19bcaf99bd17e82c62f4937dd8ea0ddd7fefd5177a32aaf7fabab01de2e1eec8",
     "2442-3195"
    ],
    [
     "d6378aecd2f0880fca0397226781083e047d04a4e14223d89c24884cb26670d3",
     "1946-2212"
    ],
    [
     "d2b6a5e9deceab356bc9ee020dbbff05b5cf53649d68361c5fb5cd9262ff013b",
     "2006-2200"
    ],
    [
     "d71ca26c03ca849b45baa1a9d2c9afa3afd66a9eee9393a75912229b9e6fe66c",
     "1921-2058"
    ],
    [
     "d3f7855b3c80049e6f7f2a322b73014c8221c2a2dd6f0ab0aa9ba798a163174d",
     "1810-1889"
    ],
    [
     "234c1042aa1b858468c4876b409c6b081b6996dc8b83351188472981f8c35bea",
     "1330-1401"
    ],
    [
     "bbb72637a57e45b972e0153c506c41bd06252d3c4c42ce0a270c10e6bb685062",
     "1361-1421"
    ],
    [
     "de195fd33774442f2d27941d8b949dfadb11deb81fb92ae3f04a9115d8fcb3bf",
     "1071-1112"
    ],
    [
     "e3c9a50466677116527c3996bdb46795102f41266133d3fb6513baf1981aa4e2",
     "1133-1190"
    ],
    [
     "6b055c22e8dae6f0ab97965022c2f7d6480fe7aa7344f179f3ae8684ab11a6fd",
     "2269-2426"
    ],
    [
     "d0f19d3a273c6ede50ff98acb5cc6d026ef05937e777b065d7daacff5998ec59",
     "1655-1664"
    ],
    [
     "ec902ea6d8fc501f0b55879027a8edf8efa3b0b1a0908c5892f166b59daf07a5",
     "1190-1191"
    ],
    [
     "7542640fe4836e6306d3f350d697c3f047999a02058200121c09e5912ec69f25",
     "2251-2345"
    ],
    [
     "ac3684fc9a82c7f8fced7c8dfc1008bc74f32998c5dabd95dc789a40027cd395",
     "2107-2298"
    ],
    [
     "edc356f26741449e329c381aa8770949fb1c12404a94a2694f34ed81d23161cb",
     "1637-1859"
    ],
    [
     "453c0fb68406e860ce9bd191411fe226cc6037f83e9165a9ab081c422f75e38a",
     "1886-2116"
    ],
    [
     "5aca6424de4be2e5c4269544bb0488d6d70a746db847354c4710c6bf3aa493be",
     "1137-1384"
    ],
    [
     "9373b08cf416c2f565e59445af56d0261476f441cee74474eeb8981958e9a3b1",
     "1338-1396"
    ],
    [
     "53eb42e8e94231b27781ae1d2e376d6668da445cb9da85e5901e21bcda45ee43",
     "1246-1351"
    ],
    [
     "f2237eba7bf6f89cfaa20b7edf36b34bfeb0340c26fe1d3ea785d562f4c4cd3b",
     "1376-1583"
    ],
    [
     "4e31a05e0408157e26f08da94f101141d9a978b2d892929728bab192c020c2db",
     "1172-1304"
    ],
    [
     "165e62713db98c40faead8e33b71b1aae222f1f2e30eea1360eb354d1c7d9606",
     "1433-1613"
    ],
    [
     "a24ed3a85410230605731b085f26b329ca92f102a1f64326a1c1c57f323ddfc4",
     "1773-2116"
    ],
    [
     "ac0b99029ee77bc9526cc1f8a2b080d4dd171e664c8b87bf3c8184fdf419ac99",
     "1688-1970"
    ],
    [
     "1c787d121f4dcf033b6137344e8f8b190fec0ce3bafa564a16f20f7f2eb944ed",
     "3027-3076"
    ],
    [
     "7c4d3f8d75737386bc11c01c431eecac9d31f6701532123420ff8f376c405a42",
     "2669-2683"
    ]
   ]
  },
  "q10": {
   "theorem": "PerpUpG0003.CurveHandlers.sell_runs",
   "statement": "952465599b76579cc9720e0a9f8f45cd2d8c34b9739694818df41e27a76f7197",
   "also": {
    "PerpUpG0003.CurveHandlers.buy_runs": "9267fc02ad44fd190ade5570f0d558a97a519b41b37828ae1b47078cfad41e2d",
    "PerpUpG0003.CurveHandlers.sweep_runs": "a163bb2144d1d62420d527eba43753d238b27a6d354618c048cee63f57cedce5",
    "PerpUpG0003.CurveModel.th9_terms_never_change": "c1e1737838848df47dd28f4638b6c350d528c767271746178dda5b6f99eb8b21",
    "PerpUpG0003.LpHandlers.claim_fees": "944c0f7a5ad22ac9a00969460fd2565bebd36a549d7429854075a14067081a95",
    "PerpUpG0003.LpModel.fee_split_exact": "ca5b6c3f36cf6c6e7e3abe834cde8a048437e441ef71cc8721be55b234418c52",
    "PerpUpG0003.LpFees.settle_runs": "cd62bb6b78a023da610799af5f8deacef0b5c760da59c4c7bbf20fae52d513f2"
   },
   "links": [
    {
     "title": "CurveHandlers.lean",
     "url": null,
     "public": false
    },
    {
     "title": "CurveModel.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpHandlers.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpModel.lean",
     "url": null,
     "public": false
    },
    {
     "title": "LpFees.lean",
     "url": null,
     "public": false
    }
   ],
   "parts": [
    [
     "794809b43662a4dc85a21b7a28027bddc41df8c384eecd3fac57ec8831b688e4",
     "0-362,364-462,464-835,837-2179"
    ],
    [
     "021845d8b042d1bc48e713c3026bc9e0666f9ee49a22b7e858046827892c5462",
     "920-1692"
    ],
    [
     "a3d762c8d5d85202c50752ba9c92820298aa0cedfda90b0fd4905db7a6771e01",
     "1309-1879"
    ],
    [
     "ebe975be4b3ec7339982f41e37f32f75a2baf1add907cb9a32d50e40144605d6",
     "1530-1899"
    ],
    [
     "0baa09267eb961f0d8f574e9044bf84922939f812e86ecb4e8b331ccda1d5661",
     "1309-1644"
    ],
    [
     "6d2e6bf47059ca8890bc3462250824701c4a7c844a89f4802337160ba841ce9d",
     "1611-1878"
    ],
    [
     "8526e54cc94e4a68350a5bcd55c26d2378782a3162799f5cf74f21cab845cd86",
     "1357-1550"
    ],
    [
     "e4196accd927a1510c5f73d2f2202d916fb4e4ae9b16e8c5a1adaeebea2fe7b2",
     "1266-1303"
    ],
    [
     "1921648f1528755516cb9c2aa28640d6de9818f68b31570033278a5555d3391c",
     "470"
    ],
    [
     "28de97549cb65976422f5d1dcba2a357fc66b8a0735f69fb3ef034bee005cc57",
     "1580-1829"
    ],
    [
     "2272e6dd090d1669f350c545d9b87a6505b1aa78f3e780f719ad15ed6f6c27c4",
     "1484-2056"
    ],
    [
     "143132f4d3123fe9f91794475701b182334ab6c1cbc01f6a020f59c91d6e5698",
     "1367-1572"
    ],
    [
     "6a0ab012c457aed57ea63e2231ad0efbcaaf6afd74ba663546942cc98e0d5fa5",
     "1176"
    ]
   ]
  }
 }
};
