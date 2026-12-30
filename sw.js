'use strict';
/*
 * Smilyft sans réseau (3.39). Ce petit programme vit dans le navigateur, à côté du site : il garde les fichiers de l'appli
 * sur l'appareil et les donne à la page à la place du réseau. Les données (séances, repas…) ne passent pas par lui : elles
 * sont déjà sur l'appareil (IndexedDB, voir smilyft-bridge.js).
 *
 * - `APP` : tout ce qu'il faut pour ouvrir Smilyft, avec l'empreinte de chaque fichier. web/offline.py l'écrit à chaque
 *   publication : ce fichier change, le navigateur le voit et prépare la nouvelle version pendant que l'ancienne marche.
 * - Un fichier est rangé sous son empreinte et son nom : une nouvelle version ne télécharge que ce qui a changé, et une
 *   installation coupée en route reprend où elle en était.
 * - Le reste (animations, maison de Smily, émojis rares) est gardé dès qu'il a été vu, ou demandé d'avance par la page
 *   pour les exercices de la personne.
 * - Rien d'autre ne passe par ici : ni Supabase, ni Google, ni Open Food Facts, ni les cartes.
 *
 * Pour tout arrêter : voir CLAUDE.md › « Site sans réseau ».
 */
const VERSION = "3.52.0.84";
const APP = {"a7a71dc10d581cbf85b0.wasm":["MWISqrqK0kL9PHy99eTK+33z5bS3Ebgbg4A3AQnmD8w=",29503994],"assets/aliments/amandes.webp":["QoZWQ6vU5fJ8uuG4n0pan0qdtWSyXPWbzZN68CKRdaE=",4112],"assets/aliments/ananas.webp":["w87IRupV5ZBqi72W+7CL51+fPVYKl+Gm/ZUCsVi9ACU=",5940],"assets/aliments/avocat.webp":["ElXKNsWB2zERfywHMlrDW1zaHfBUwZPBDFD9YaSn1SY=",3380],"assets/aliments/avoine.webp":["1V0tQqPuFj5hPQSf6/7E/CU5uzxsjYLTDP2BxWBfp9c=",5428],"assets/aliments/baguette.webp":["5rCy4XDjFcOqU9e0OOI7AG0iTy7AD7W8LQBWvDwZcA0=",5584],"assets/aliments/banane.webp":["mxGJcwiSvDrkypx5Kuxt2fVXeOsIQzsTCeUoBqAncyQ=",2234],"assets/aliments/barre.webp":["xZ5sMFrhGnokfNETLJVTtvY0qI4DnZ+N/sedMy/JSVU=",6762],"assets/aliments/beurrecacahuete.webp":["OqXXK3C4rdcduSJSO29TmOCdzlQqe38i4gWUBqAIl+k=",4552],"assets/aliments/biere.webp":["TzuXdiyP/hLv3CsIMLRqhLAWbvOd6s//QR/7VUOU8WU=",2570],"assets/aliments/biscuits.webp":["9Gkxb3B7h0tc0J7v/0Kkutl5jbvBs7fiilErX83X1Ug=",3966],"assets/aliments/boeuf.webp":["vC9r4wHDRWRByU2N9ZzSL3YPH3R4iJkOWm5X/Fja72o=",5658],"assets/aliments/brocoli.webp":["zvAynZJL8XoHfKb5PgKLjijCsBMclT3MUsRRhyVqc9k=",8328],"assets/aliments/burgerseul.webp":["RKo8zkXiLh7JqQdSKF2b98TqZv50C1JIfZILx0+BtOw=",6634],"assets/aliments/cafe.webp":["GZd+aDZiEzuZPHmIIWq3zpooPAYDpFM67wc9cw7OoJ8=",2292],"assets/aliments/cajou.webp":["tVUWYjiKxG2VVWsM8kGGVBEC/366h12efocEAbwS+zk=",3290],"assets/aliments/carottes.webp":["fyvwVeeMtIKQCEYQH3Col1tV1wDKH1mx6QTbwPVKYDU=",4044],"assets/aliments/champignons.webp":["tz5QscXnQojqNCK+PuosqjTR1OVmVna4H8WUURNfiqw=",2408],"assets/aliments/chocolat.webp":["Cq4EDRzJTy7Z7yA7od10X71nO++l62hVRaMEQkco7YE=",2252],"assets/aliments/compote.webp":["lvwuJFZ0gJ6LioQ4j+SNMoJTGbc0bUW7hTvlIn0HXO8=",2282],"assets/aliments/concombre.webp":["Cxl00S95gfuKo9iqlIz94X+07F14u142XTWTprNlXhM=",2686],"assets/aliments/confiture.webp":["aAXmdKtP5F/U/li97dVvOnNNVDo4p3uM7cl1+q70Ckc=",2640],"assets/aliments/cornflakes.webp":["Cp7yX4gyqPZkqoBBK/qPTqXhLyDg1qWGYSyXzD3wvro=",4468],"assets/aliments/courgette.webp":["Y17w+HzZn5qDcvos3vN8S4fx4+MpmhRnjYANHL//jc0=",3776],"assets/aliments/crevettes.webp":["N30zlwtGoLGP0kZ7L3pQpj+dbxwUVjQ8K3iIL77IGQM=",4726],"assets/aliments/croissant.webp":["UEBeKcn0n3izRn3MyWKWEwYtBM7/lIZfVDEyD+RxmlI=",5048],"assets/aliments/cuissepoulet.webp":["9qo90Cqr2B8mXeK7Rmdb3BjqBjjjhnIAkh9Hedoijig=",4012],"assets/aliments/dattes.webp":["0kHbSRuVhBboDnfHAlCuGP7ToGaAcF8SpaTySWnXXX0=",3948],"assets/aliments/emmental.webp":["+L6HV6ZsQiyHjYlSeBJyEFYV8OVlslPa+IXhM4YR7Ok=",2458],"assets/aliments/epinards.webp":["wkbOVzZK7kKZnAJhwfXfBpz+gXBoJETq5Na3jRIFfak=",4438],"assets/aliments/fraises.webp":["HzyLb4w4928CBTGShPFLOnG77lff0UFbIga/Rju7EX8=",7394],"assets/aliments/frites.webp":["YBksIOm9c7PnW6dVEl65sJvzTEbriTJyB58DkeH1mu0=",4520],"assets/aliments/gateau.webp":["bl5tuMNtAhL43861IZXlCP/g7mG1Fg/rOGNEpOnsTlY=",6982],"assets/aliments/glace.webp":["M8c3YuVumhw+vFzlwZrGpYEv1bG6R3yZPye93YhpEZA=",3524],"assets/aliments/haricotsrouges.webp":["mrE5O/0WhEEcyffhyo7eBXMW8qVQa/hf0drTd/0835k=",4022],"assets/aliments/haricotsverts.webp":["CdomMKQNgbGRvL7tB9csqYqjEf6nz1xxm0jRB1r8F6o=",3768],"assets/aliments/huile.webp":["bsDmdLpGN9gZEmeyvn/WjKkRCplAUe4r2GyCrPkftiI=",2770],"assets/aliments/jambon.webp":["zttd8pu1NxkLH7LaEDabbhhJ69HdzF+LZnRlg6narGw=",2988],"assets/aliments/kiwi.webp":["KBt1FRYXv+0XJgKCWRA/Fs+dhRpAe4xkcYyXvnxpoxU=",4036],"assets/aliments/lait.webp":["dZMU+1X5v4Auou6dFp8y1Vm4vElZ3M0koKyoBCHQIao=",1788],"assets/aliments/laitue.webp":["sdS+K325p43bob6dLsgJSt8qB0MrBStfpgqkVr5G0a4=",6434],"assets/aliments/lentilles.webp":["7V2ex2hdf3QnTHr6jYHjQE/DEiVJwseKU6AfkJE/HYg=",4018],"assets/aliments/mais.webp":["L/jtNwUMsH5zXk24EdHvm8VTCXCZNmUwKtRetyv0Sto=",4046],"assets/aliments/maki.webp":["7XLsYm7M5Q67duVR1oJAP/Ej4Fmag6RPZG73BPF17Zw=",3996],"assets/aliments/mangue.webp":["YVKGeUlBE5/TLRpgQpogJRMQU1oQxR49fgEGH/MTme8=",2272],"assets/aliments/miel.webp":["zWGzmFVeKKYys4UGxrs/5lUGQlyaTozOVKsO65Iahws=",3170],"assets/aliments/mozzarella.webp":["7YIDXfn5MkFejGIz0Mm3x8/e9NFDe8JBA0C7a6Mv0j8=",1298],"assets/aliments/muesli.webp":["ul4RHLp4UP2S0f4HUd94gYfXww4B4j42tGPzXkMb1Do=",5648],"assets/aliments/myrtilles.webp":["5fk/oj6udNHShPE6tlZAwAPoWojFFxszA1CwRKMUKBo=",3414],"assets/aliments/nigiri.webp":["KNyDxmeCIjZnUaKPC78L23emnYFPP21/MYum05pCJR4=",3488],"assets/aliments/noix.webp":["kFgEdIC5TRTurKjv3scz/s6aKMmrJKCF10MVLG1sRMI=",4734],"assets/aliments/oeuf.webp":["+YwhIUccfInc97a2TtTpRR/PCoJ1maoGzw0ssjPFbs0=",2128],"assets/aliments/oignon.webp":["hiIItTJo03iRRGdOyd4ZowkcU1FjucRCQBnBoOof1Hk=",2490],"assets/aliments/orange.webp":["h0rmcQYDdi5KpOhfe3ZQ5xcEuYiQheBZilhjrhLCGRE=",2458],"assets/aliments/pain.webp":["2UOkV7O69fQIN831tMkEJNb12lz1pEo03fb6fjodCyY=",9788],"assets/aliments/painauchocolat.webp":["SVoDXlo1oZ3ylcUeBdtijc7NKIZiTv3yTHVRDD0c6uc=",4726],"assets/aliments/paindemie.webp":["TuXGQHdbyTEb0yP5xh40Gbqn8WhiB72nOdsfBqM298U=",5454],"assets/aliments/patatedouce.webp":["MkYjoCeDuJfli9revBG/+XS6kPZO3JzuP7MKtaOBFmM=",2374],"assets/aliments/pates.webp":["/+SH6ieOjTfrjF4b+pqBWYPHsxZvMnVv2Zge1Hel/Ec=",5606],"assets/aliments/petitspois.webp":["Ia2IAqRedjkgwFXBxaBtcXBi/2ZNtg7B2J7wk7XUijk=",4052],"assets/aliments/pizza.webp":["Yhn0Qz8izRA4h1jZj5uShHPn2oNhpil3NEzEgrBg9is=",8970],"assets/aliments/plat_bolo.webp":["MqZM3vDlS2eD8TxtivEQ7xxONemni3Ee7994cw/8wdU=",20248],"assets/aliments/plat_bowl.webp":["1tB25Nocl0q/jTINBfb6juaDQl6OSVP3RTM/C7CwNxU=",21514],"assets/aliments/plat_burger.webp":["l/xBI+4EEPf2lycwJA1/cfgJz9dLI9Nb3yWM2zV9M6Q=",16792],"assets/aliments/plat_omelette.webp":["9NuY4IdMByFWRZyhy3kTZY6xgeDU018uWpdjsEi9ABw=",20794],"assets/aliments/plat_pizza.webp":["5wP5/9hb4lltYbNQzL6e6qstALtTg/gt8Dp4K5ZjIgw=",15306],"assets/aliments/plat_porridge.webp":["Xvi6/UxfKgphe5J9l6gM+cega6RsrwNA2mVvrkSXFcU=",20506],"assets/aliments/plat_pouletfrites.webp":["tzyfMGNnszKF65TgMCWoQW7MGor8HbuX502tTDm0jjk=",21346],"assets/aliments/plat_salade.webp":["45VVDXjXxA3iIQ1n3DYwYZ192CsJYgYTRs08Q5u1o/A=",12380],"assets/aliments/plat_saumonriz.webp":["jX5waqRkpiBkjot6ROsWswjWwtoLHOLGMQU994uANSk=",20372],"assets/aliments/plat_sushis.webp":["+3Uy4gAERvnBitj8y5Gm3jdpLKR4bZPwz1Ibk6cgyAw=",16366],"assets/aliments/plat_tartines.webp":["K7FWcZnFaogmjW0N09XVSM0EYG74lvKmZLIX5hO24Bk=",23088],"assets/aliments/poire.webp":["/NcBeptSWBGZShbl5Yr/jk1hgI2m1LtGgJy5Bbg3EpU=",2600],"assets/aliments/poischiches.webp":["hkFN7TAKfqsWPiCvAxfCBK+rAQnRngYdFawylSqCIDU=",4088],"assets/aliments/poissonblanc.webp":["9n/jk157j5qO8IFwrG36sYUBdLuzVyswd3o871bzcRE=",1504],"assets/aliments/poivron.webp":["PaTi7QRSpRtvXYYRacQUprQilCjrLf1EiJSu+Lk+rgU=",3382],"assets/aliments/pomme.webp":["9MdL2NjDiHufHqUR3NjsnEhoU3OefGNn/x/ER12do2Q=",3082],"assets/aliments/pommedeterre.webp":["RmyN1eB3FiOr1XxJmZqrH+zgBGezMfc+ygkTgZZmiMo=",3174],"assets/aliments/poulet.webp":["AxI1t97s8ScVRxJ8gXMss/4a6g0syfhX3Uoyl4IfEpg=",6448],"assets/aliments/quinoa.webp":["/7RgO6SGkaAD9cngvajM/3L1X6QGI+OSzWZvmeXw4bA=",5944],"assets/aliments/raisin.webp":["gD5CvhcoVyZ392gFQfTBTjxsGg4GavYtFbAWFULZrRw=",3140],"assets/aliments/riz.webp":["HweV/BfdCugngMVbzgIcglD+XsIVayVuhQuhQ82YHM0=",2736],"assets/aliments/salade.webp":["65d8WIAUc0sE2IRBF1HHigL4J/ZhawYvjYxQewQStVc=",7100],"assets/aliments/saumon.webp":["Buz4lSDTcv9ZEQaAO9WdZF0S7/zGEq6wpuqOOVcwotY=",5302],"assets/aliments/semoule.webp":["G+bM/WZDQc7mccKi21giO06DYKtFtRbHAc8GHSkysJE=",3778],"assets/aliments/soupe.webp":["ITVmdzyP003B3PdsVNqkMhJGW6XqvHpPvVvybyU/uxM=",4848],"assets/aliments/steak.webp":["Q9VQ/NOsy+/ddwQ+DjDvWVd/teKzhALwKrICvscY730=",7924],"assets/aliments/sucre.webp":["3W99HjfyGaMYYXPna1BMekoB/wU9gXQ+6iHIo//ctbM=",1298],"assets/aliments/tartiner.webp":["85xFUNyPrSBnT1GAs1lhlK4+mOLiFgPed/drpLFL2ZU=",1964],"assets/aliments/thon.webp":["Qu5HQwZsPk7U4PjIEobEJWPE9f2PoGtpiYN5KhElHzg=",5270],"assets/aliments/tofu.webp":["wXI5tFdNhn1oRsdawKRg6/qHu/ZCzCdgj0i8ROexPC8=",1670],"assets/aliments/tomate.webp":["IRaJBwHybE9wxPLL/BE6mj7Tv6A8WhXIMmev/AysP1I=",2992],"assets/aliments/whey.webp":["dO1bpMIKt/iRLmNQh7CnGYdNjjGbQOyqMLI9vZkRYfI=",2218],"assets/aliments/wrap.webp":["wqbbrUSMZVyc5wCxz3W7qJY2LPoyGIryhP1jIpGyIq4=",4242],"assets/aliments/yaourt.webp":["8CN12wyHcgxGLCpkDla5j3SL+JRKWzl4EjmgJOJYis8=",1508],"assets/gv/exercises.json":["afy0GjB8/GMJHHiZMYSICDi+2Yvi6K2lV+O8p0AWdl8=",1004424],"assets/index.json":["CIQGWPSqn58f0T5l09Q4WIr7qKyVdF4U8HCsRQ9RCb0=",90769],"assets/smily3d/moteur.js":["4Pi35uX4XDTIjnMQehfoqEFaKrt2HM+kRJeu62z7opQ=",52084],"assets/smily3d/salle.js":["Z4h/lunb/4/soXnetgeiaEInQVQ1sURmpmAXBKA3d4g=",52794],"assets/smily3d/smily3d.bin":["wsYTSUnROVOAD835o/hMeyougPNtUAIBRcfUr6z5Vek=",3326192],"assets/smily3d/smily3d.json":["v+66ozk3DTBjM0L2TC1LNRwdMfJoYBRsK//kFwYTB0U=",85729],"assets/smily3d/tenues.js":["zw8LHGh8+xUW1QptjYT4uMBwkvnL6v+mVYNydF6RPos=",21100],"assets/smily3d/traits.webp":["cN3AGqEQI1soVEqLF9ckp8nVMhFGsMn/Wo+O7RFHIQU=",509322],"composeResources/fr.mathias.elan.resources/drawable/ic_stat_elan.xml":["ryYUZgGqr+2Lg1oX83ujsRI9UCepfhoWSlk2dTAKS3g=",4941],"composeResources/fr.mathias.elan.resources/drawable/smily_content.webp":["7dDyCcoBesVtPrh8ahlNmvJlbtZn+8LNv9Gyn8w8Fyk=",18264],"composeResources/fr.mathias.elan.resources/drawable/smily_decu.webp":["6K5t2p16ii4MPfz/FUNXdriSyx0jy65C+2eXX7U64W4=",14510],"composeResources/fr.mathias.elan.resources/drawable/smily_diete.webp":["Gq/lR4ChK3hXsp4L1L2TQrX9Z2Cl1VryxNaUci+CCKY=",20890],"composeResources/fr.mathias.elan.resources/drawable/smily_equilibre.webp":["rKunHx/1qrq8I/PjE9vc1UAkNv6U3rm/BORT2EyvRx4=",22226],"composeResources/fr.mathias.elan.resources/drawable/smily_fatigue.webp":["fEznTGc0tzmwGMn/D5sDb2sB6tvIvJuV15Gaa9u/c0M=",19948],"composeResources/fr.mathias.elan.resources/drawable/smily_fier.webp":["ivlBsu/SRWz/Po3dun4BczijidCaTtvnw/9GyPckib0=",18730],"composeResources/fr.mathias.elan.resources/drawable/smily_heros.webp":["KVpTcEk83IEt4m6IcXl/gZVjV90z//Aog6iIxLim3Og=",43998],"composeResources/fr.mathias.elan.resources/drawable/smily_heureux.webp":["AVyWu4nEfFdVl9GULxvFzONKWHOJunhrJl7fqS9YJug=",17888],"composeResources/fr.mathias.elan.resources/drawable/smily_hydratation.webp":["lUQw9nKggBXREFD7TrQiTCMYBDF2FfseM5A/YGHuGIs=",22334],"composeResources/fr.mathias.elan.resources/drawable/smily_motive.webp":["oepvWw4xcnfukh7RpgiE3AzaMrH2Ydp9UjDfUhpsFt8=",18372],"composeResources/fr.mathias.elan.resources/drawable/smily_objectifs.webp":["tctFuSu07o/o6IcLLRN2056kp22OU8Re+/lhy509HRQ=",43234],"composeResources/fr.mathias.elan.resources/drawable/smily_oeuf_1.webp":["3YlogPAXpwWsrhQ65nAy5AhMDNfgL3KP+NLWJSQy/pc=",12760],"composeResources/fr.mathias.elan.resources/drawable/smily_oeuf_2.webp":["xGgRtyiNAza0dGdrm83eHjf1h/9lAwrMw0ktZY+5AzU=",15684],"composeResources/fr.mathias.elan.resources/drawable/smily_oeuf_3.webp":["ZICaHLTQ08bZuOSgA3VIMxF8Cr6voCV6W3wsnpEKTq0=",16654],"composeResources/fr.mathias.elan.resources/drawable/smily_repos.webp":["Dayf2qMGVYFwLB9cyJ3IuIe9Qt8BWXV+xrtZu9gjTXA=",19054],"composeResources/fr.mathias.elan.resources/drawable/smily_salut.webp":["GpOVX2JiTnoufndAqeeVl2t5+fYKREMMnIMo3oITtX0=",34566],"composeResources/fr.mathias.elan.resources/drawable/smily_sport.webp":["u5sKmHpXb4MV4AzHYKHzJZXc/vSWYagYFnlJwwOlayY=",23096],"composeResources/fr.mathias.elan.resources/drawable/smily_tete.webp":["LGRDIUu4PG98wP4n9k1xSYOxNd+fLSPW44/sZn5hZqk=",13438],"composeResources/fr.mathias.elan.resources/drawable/tenue_belt.webp":["g+5PWHdHeGFYLmnYDgOjd7eCas5fvNVfzOYJXbJM8gs=",11558],"composeResources/fr.mathias.elan.resources/drawable/tenue_cap.webp":["MBQQsteAA8hQil42c1PRY7n+BTH9Nwbah4LvmTFEYX0=",7424],"composeResources/fr.mathias.elan.resources/drawable/tenue_cape.webp":["J4tJi30PnVxwBdyrgHFzZGBNoCwjWBCk+ZQy224g/6E=",9368],"composeResources/fr.mathias.elan.resources/drawable/tenue_crown.webp":["YsvG4ebvp2oIsMmrrFenJpLNshF+xR5dape1N7/yYyw=",7750],"composeResources/fr.mathias.elan.resources/drawable/tenue_gloves.webp":["kBZ5DeNlvFzGV3oqCwcjrLztwirKrkgJNxOQvSmNvw8=",5392],"composeResources/fr.mathias.elan.resources/drawable/tenue_headband.webp":["+GELrF83fKZ41isBxH0JHljzCy+xmBl4m8rkTxnFS5o=",6672],"composeResources/fr.mathias.elan.resources/drawable/tenue_headphones.webp":["cZ5Dy8IagIu9Xm78Z9mw9vQyxXVWN9JIvOl7nfrQsss=",8576],"composeResources/fr.mathias.elan.resources/drawable/tenue_sunglasses.webp":["eNrGz2RLT36KPq0H6CpaTgpMFp9LGQudqsaCEHK2BgU=",8120],"composeResources/fr.mathias.elan.resources/drawable/tenue_wristbands.webp":["kay5PZndw03yFXj7RffPFFQ+R5M437+9E9/KF/HcIk0=",5470],"composeResources/fr.mathias.elan.resources/font/barlow_condensed_bold.ttf":["fd4wf6iH/GX/WDDPrad6fezF2ujTyBbJ05uj8a8cTtc=",87120],"composeResources/fr.mathias.elan.resources/font/barlow_condensed_semibold.ttf":["DYWvgT/D7YfbDGJlUVaJsu71y696qxeSJSjfyVos1z8=",86636],"composeResources/fr.mathias.elan.resources/font/figtree_bold.ttf":["iKrQv8z0e8Yxq9E1GgyBW+mO31jCyHBvct6ySlMWOdY=",36164],"composeResources/fr.mathias.elan.resources/font/figtree_extrabold.ttf":["QITGDDwk+fo/qSubVXwH0Q0qk+r1HgSOFyhxkELLO/M=",36236],"composeResources/fr.mathias.elan.resources/font/figtree_light.ttf":["1F8q5aDy1YsA09RgVv25KIIBufKSihv5YDQro0fIxmA=",54292],"composeResources/fr.mathias.elan.resources/font/figtree_medium.ttf":["+KkMAbxMMaqEvly/8+gHhL/A2jflqqI+ueBRCLm6Ds4=",35996],"composeResources/fr.mathias.elan.resources/font/figtree_regular.ttf":["gfP8nY1OMH5a4N1DoD0i65DVC2zHIkFVLEYKWbZzGzE=",35976],"composeResources/fr.mathias.elan.resources/font/figtree_semibold.ttf":["tdP+cU+Cg7ByV5yTGMbL6eAoylHWujPu0EEqgo7DMdo=",36216],"composeResources/fr.mathias.elan.resources/font/outfit_medium.ttf":["mp9GV3bmU81hdWYdhEVV4IaE1DJRjx0sYhvLMAZZj5w=",47800],"composeResources/fr.mathias.elan.resources/font/outfit_regular.ttf":["aoyb6FamueCcZmFWNJBGFhUsneXkTbNDo87SQEecWGo=",47844],"composeResources/fr.mathias.elan.resources/font/outfit_semibold.ttf":["iQDfVya1pvI+cjWU8R1eon5pW9hciE8Y2I7QgFRP4gU=",48456],"conditions.html":["tPhDZIw1ogtjUxR8RfXV/2Ab1LFifUM2ClMm57hYCAo=",7884],"confidentialite.html":["cNSwFL+ZlBZiZR7zq+JlDFRg7QvgX7DcnZ5C5Z9Mt14=",10086],"credits-en.html":["VrjKS2EHOOvb3JBqBxLovwe2evwzUCAdheRzp1kRfFY=",3521],"credits.html":["6L/Sy1bhGkyo+1zzvt0vEXSatCdiDNYSdyCqmP897sc=",3734],"dd568dbcd078c0adf7cf.wasm":["WGXn2c3z8ek4hdNzUrVIb6EGZaRw2cEwSu35uWSdXaw=",8293336],"delete-my-account.html":["143BkV/u5aPrA7I212zc15Mi/rreVNl1Y1zLajBBlA0=",2641],"depart.js":["64wHTvHY+TCPn4M1q1TX5e/bpbNzp12I/wZZjsiYk4o=",2906],"fonts/emojis.ttf":["PFBy8aHaNpPkGF04Svyadj5jixnXVwTcPb/08DabIo8=",1084972],"fonts/symboles.ttf":["K71mlrI7Qf+WFlbfOIBsrkFi+/jtKLPPUnJ21ir60y0=",94844],"google.html":["1dfwqlU2GDiBeFyhCJdcDRWyR8axy/qiz9xC8rLr5hA=",1417],"google.js":["ae+ZpFscy2QhtLC2+9viSk2+5iqw64CQj3kUZP+vTCg=",1215],"icon-180.png":["k5YFzXdDxLoHeqMnVRlZSGOU1tm0AEUxDxhBKLkeBqI=",20298],"icon-192.png":["XHj3RyrM2/vfsBpe1msvYKcVQlh5aiNCrOEcAmJzKGw=",22194],"icon-512.png":["Zlu01JkNAI9ej3H7RQi0U27KfWNm5cTDnSOMzJ+dXC0=",85135],"index.html":["7uFNbzjFFi1eWdv86i0v09a6eqYDPKUax+QU6nlBuLY=",9684],"juridique.css":["HL4zUbAzG4KuM6YKlNYQJtjD+R05pg/I2O50juTZ9SA=",2121],"langue.js":["FMxhNWIWUA4svNwLhJYyIGXiOw/Q/AC0naKweGCtFxM=",734],"legal.html":["ssb9Zn1kntMq1LVU/AoCXJNzBSycUbMOZnIu0Rh+LKk=",2599],"manifest.webmanifest":["OBcd1VYI7p/rsWsSs3TOV/V9idStvUYtVWH8x/+3Va4=",444],"mentions-legales.html":["S6e/SsTppcEr/s6txvtpcnSlZ5h2Kp3I54AxhhPXHEU=",2738],"offline.json":["vdRDM9NRJeGaNuzfk2qEq5ozTPedu+GVsVszWDSpOOs=",184682],"privacy.html":["FV5PL/0IGmuMUpsQvJ9i/byGxNWsLMg4e2IPRvt/1TA=",9688],"smilyft-bridge.js":["yx/sd4NP18lkUj0dYhLGDUc1LtoVkJUUG0wpqAL5q/M=",58093],"smilyft.js":["2/OPIJdc8EtFZE1OeW54iVNsAnf/4YyE3sOriPFIAJ0=",554783],"supprimer-mon-compte.html":["Afl96Ghg9CBHD52gfuCOVR7hsbdHAN5SrR3CjcMSIJI=",3848],"terms.html":["4tvifaDhYjzOsZsRyaomPtLWuAMmoXWPZZb6t8Og70o=",7469],"vendor/noble.min.js":["6Hgw3oUjoq71zf7tcZs77BQtsLXB8BDfZ4oOaYBM5z0=",15882],"vendor/sql-wasm.js":["1qnMI07xEExJ1cN1a8XIXjEiE+nQcv3NtFIwiaUdD80=",63692],"vendor/sql-wasm.wasm":["aRj9VMEZIBG4WvA2WoGUEShbtVebmuanMId4oXUKJ2U=",688280],"vendor/zxing.min.js":["18yPad1wvc86wAya5XK/KsufQTK6N5xy34QuTbkYZS0=",336008]}; // chemin -> [sha256 en base64, taille]
const OTHERS = 'offline.json'; // les autres fichiers : dossier -> { nom : début de l'empreinte }
const STORE = 'smilyft';
const HERE = new URL('./', self.location.href);

const place = (path, mark) => new URL('~' + mark + '/' + path, HERE).href;
const mark = (sha) => sha.slice(0, 10).replace(/\+/g, '-').replace(/\//g, '_');
const placeOf = (path) => place(path, mark(APP[path][0]));
/** Même adresse que celle demandée par la page : ce qu'elle vient de télécharger est repris au lieu d'être redemandé. */
const address = (path) => new URL(path + (/^smilyft[^/]*\.js$|^assets\/smily3d\//.test(path) ? '?v=' + VERSION : ''), HERE);

/** Fait [work] pour chaque élément, [many] à la fois ; s'arrête à la première erreur. */
async function each(list, many, work) {
  const left = list.slice();
  let failed = null;
  await Promise.all(Array.from({ length: many }, async () => {
    while (left.length && !failed) try { await work(left.shift()); } catch (e) { failed = failed || e; }
  }));
  if (failed) throw failed;
}

async function tell(message) {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(message);
}

/** Ce qui est déjà gardé. */
const kept = async (store) => new Set((await store.keys()).map((r) => r.url));

// ---------- l'appli elle-même ----------

/** Va chercher un fichier de l'appli et le range, seulement si c'est exactement celui de cette version. */
async function bring(store, path) {
  let why;
  // « reload » : juste après une publication, le navigateur ou le serveur peut encore donner l'ancien.
  for (const cache of ['default', 'reload']) {
    try {
      const r = await fetch(address(path), { cache, integrity: 'sha256-' + APP[path][0] });
      if (r.ok && !r.redirected) { await store.put(placeOf(path), r); return; }
      why = new Error(path + ' : ' + r.status);
    } catch (e) { why = e; }
  }
  throw why;
}

async function install() {
  const store = await caches.open(STORE), have = await kept(store), all = Object.keys(APP);
  const size = (list) => list.reduce((n, p) => n + APP[p][1], 0);
  const todo = all.filter((p) => !have.has(placeOf(p))), total = size(all);
  let done = total - size(todo);
  tell({ smily: 'install', done, total });
  await each(todo, 4, async (p) => {
    await bring(store, p);
    done += APP[p][1];
    tell({ smily: 'install', done, total });
  });
}

/** Efface ce qui n'est plus de cette version. */
async function tidy() {
  const store = await caches.open(STORE), others = await otherMarks();
  if (!others.size) return;
  const keep = new Set(Object.keys(APP).map(placeOf));
  for (const [p, m] of others) keep.add(place(p, m));
  for (const r of await store.keys()) if (!keep.has(r.url)) await store.delete(r);
}

self.addEventListener('install', (e) => e.waitUntil(install()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim().then(tidy)));

async function appFile(e, path) {
  const store = await caches.open(STORE), hit = await store.match(placeOf(path));
  if (hit) return hit;
  e.waitUntil(bring(store, path).catch(() => {}));
  return fetch(e.request);
}

// ---------- les autres fichiers ----------

let marks = null;
/** Chemin -> début de l'empreinte. */
function otherMarks() {
  if (!marks) marks = (async () => {
    const out = new Map(), hit = await (await caches.open(STORE)).match(placeOf(OTHERS));
    const list = await (hit || await fetch(address(OTHERS))).json();
    for (const [dir, files] of Object.entries(list)) for (const [name, m] of Object.entries(files)) out.set(dir + '/' + name, m);
    return out;
  })().catch(() => { marks = null; return new Map(); });
  return marks;
}

async function markOf(body) {
  const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return mark(btoa(String.fromCharCode(...sha)));
}

/** Range [body] s'il a la bonne empreinte ; faux sinon (ancienne version encore donnée par le navigateur). */
async function keepIf(store, path, m, body, type) {
  if (await markOf(body) !== m) return false;
  await store.put(place(path, m), new Response(body, { headers: { 'content-type': type || 'application/octet-stream' } }));
  return true;
}

async function otherFile(e, path) {
  const m = (await otherMarks()).get(path);
  if (!m) return fetch(e.request);
  const store = await caches.open(STORE), hit = await store.match(place(path, m));
  if (hit) return hit;
  const r = await fetch(e.request);
  if (r.status === 200) {
    const copy = r.clone();
    e.waitUntil(copy.arrayBuffer().then((b) => keepIf(store, path, m, b, copy.headers.get('content-type'))).catch(() => {}));
  }
  return r;
}

/** Garde d'avance [paths], demandés par la page. */
async function keep(paths) {
  const store = await caches.open(STORE), others = await otherMarks(), have = await kept(store);
  await each(paths.filter((p) => others.has(p) && !have.has(place(p, others.get(p)))), 4, async (p) => {
    for (const cache of ['default', 'reload']) {
      const r = await fetch(address(p), { cache });
      if (r.status === 200 && await keepIf(store, p, others.get(p), await r.arrayBuffer(), r.headers.get('content-type'))) return;
    }
    throw new Error(p);
  });
}

/** Parmi [paths] (ou tout ce qui commence par [under]) : combien existent, et lesquels ne sont pas encore gardés. */
async function missing(paths, under) {
  const others = await otherMarks(), have = await kept(await caches.open(STORE));
  const want = under ? [...others.keys()].filter((p) => p.startsWith(under)) : paths.filter((p) => others.has(p));
  return { total: want.length, missing: want.filter((p) => !have.has(place(p, others.get(p)))) };
}

// ---------- ce que la page demande ----------

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== HERE.origin || !u.pathname.startsWith(HERE.pathname) || r.headers.has('range')) return;
  const path = decodeURIComponent(u.pathname.slice(HERE.pathname.length)) || 'index.html';
  if (Object.hasOwn(APP, path)) e.respondWith(appFile(e, path).catch(() => fetch(r)));
  else if (/^(assets|fonts)\//.test(path)) e.respondWith(otherFile(e, path));
});

self.addEventListener('message', (e) => {
  const m = e.data || {}, port = e.ports[0];
  const answer = (work) => e.waitUntil(work.then((r) => port.postMessage(r || {}), (x) => port.postMessage({ error: String(x && x.message || x) })));
  if (m.ask === 'take') self.skipWaiting(); // la page a démarré : la version qui attendait peut prendre la place
  else if (m.ask === 'version') answer(Promise.resolve({ version: VERSION }));
  else if (m.ask === 'missing') answer(missing(m.paths || [], m.under));
  else if (m.ask === 'keep') answer(keep(m.paths || []));
});
