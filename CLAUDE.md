# Règles du budget

Règles de calcul décidées avec les utilisateurs. Toute modification du code doit les respecter.
Le dépôt est public : n'écrire ici aucun nom réel, e-mail ou IBAN.

## Dépenses et revenus

- Une dépense, c'est de l'argent qui sort. Une rentrée d'argent, c'est un revenu.
  Exemple : +150 € reçus et 140 € dépensés dans la même catégorie = 140 € de dépenses et 150 € de revenus.
- Exception : dans les catégories où un remboursement annule une partie du coût (santé, assurance,
  mutuelle…), le remboursement diminue la dépense. Réglable par catégorie (« Remboursements déduits
  de la dépense ») et par ligne (badge ⇄). Une catégorie ne descend jamais sous 0 € ; le surplus est un revenu.
- Les mouvements internes (entre les comptes des membres du foyer, ou entre eux) ne sont jamais
  des dépenses ni des revenus.

## Salaires

- Un salaire reçu le mois M compte dans les revenus du mois **M+1** (affichage « Mois » et Total).
  Les dépenses restent dans leur mois. Concerne la catégorie Salaire (Perso) et « Revenus du foyer »
  (budget commun). La ligne reste dans la liste de son mois, avec le badge « → compté en … ».
- Exception : tant que le mois précédent n'a aucune opération importée (ex. janvier 2026 sans
  décembre 2025), le mois prend son propre salaire en attendant.
- L'affichage « Paie à paie » n'est pas concerné.

## Virements nommant un membre du foyer

Un virement (entrant ou sortant) dont **la personne en face** est un membre du foyer (le nom vient
juste après « VIR INST », « VIREMENT DEPUIS… » et correspond au titulaire d'un compte connecté).
Un salaire ou un remboursement qui mentionne seulement le nom d'un membre ne compte pas, ni un
proche qui porte le même nom de famille.

- **S'il a une correspondance sur un compte connecté le même jour** (n'importe lequel du foyer :
  le même montant dans l'autre sens) → **virement interne** (neutre). Les virements internes sont
  instantanés ; seul le week-end compte comme un jour (samedi, dimanche et lundi), car une banque
  date du lundi un virement du week-end.
- **Sinon** → l'argent va vers (ou vient d') un compte du membre qui n'est pas connecté à l'app
  (Livret A, LDD…) → **épargne** : un virement sortant l'alimente, un virement entrant la diminue (retrait).
- **Toute l'épargne compte dans le Foyer**, même celle faite depuis un compte perso. Dans le Perso,
  la ligne est marquée « Épargne · comptée dans le Foyer » ; elle s'ajoute à l'« Épargné » du Foyer
  (mais pas au « Reste » du Foyer, puisque l'argent n'est pas sorti de ses comptes).

- **Les virements internes doivent se solder** : chaque ligne « Virement interne » a sa contrepartie
  sur un autre compte connecté le même jour (ou, pour une ligne saisie à la main, un montant opposé
  le même jour). Le récap de l'onglet Dépenses affiche « ✓ Soldés » ou « ⚠ n non soldé(s) · écart X € » :
  une ligne non soldée signale un problème d'affectation (filtre « Virements non soldés »).

Les lignes classées à la main par l'utilisateur ne sont jamais modifiées automatiquement ; le
badge ⇄ permet de basculer une ligne entre épargne et virement interne.

## Total du foyer

- Épargné = revenus − dépenses, en ignorant les mouvements internes.
- Les relevés des comptes d'épargne servent seulement à savoir où est l'argent (« Placé »).

## Vacances

- Le Récap liste les lignes de la catégorie « Vacances - voyages » du budget affiché (pas celles des
  budgets perso). Chaque ligne peut être affectée à un voyage et à une sous-catégorie.
- Une ligne non affectée à la main est rattachée au voyage pendant lequel elle est datée (devinée).
  Une ligne affectée à un voyage compte dans ce voyage même hors de ses dates ; affectée ailleurs
  (ou « Non affecté »), elle sort du voyage de ses dates.
- Un voyage ne contient **que** des lignes « Vacances - voyages » (plus ses dépenses en espèces de
  cette catégorie) : jamais d'autres catégories ni de lignes perso. Un voyage ne dépasse donc jamais le Récap.
- Les sous-catégories sont communes à tous les voyages (Vacances › Sous-catégories).
- Rien de tout cela ne change le budget mensuel.
