# Règles du budget

Règles de calcul décidées avec les utilisateurs. Toute modification du code doit les respecter.
Le dépôt est public : n'écrire ici aucun nom réel, e-mail ou IBAN.

## Dépenses et revenus

- Une dépense, c'est de l'argent qui sort.
- **Le seul revenu est le salaire** : la catégorie Salaire (Perso) et, dans le budget commun, le
  versement de la paie de chaque membre sur le compte commun (« Revenus du foyer », voir plus bas).
  Seule exception : les lignes classées à la main dans « Autres revenus ».
- Toute autre rentrée dans une catégorie de dépense (remboursement, ami qui rembourse sa part,
  avoir, mutuelle…) diminue la dépense de cette catégorie. Une catégorie ne descend jamais sous 0 € ;
  le surplus n'est compté nulle part (ni dépense, ni revenu).
  Exemple : +150 € reçus et 140 € dépensés dans la même catégorie = 0 € de dépenses, 0 € de revenus.
- Les mouvements internes (entre les comptes des membres du foyer, ou entre eux) ne sont jamais
  des dépenses ni des revenus.

## Argent qui arrive sur le compte commun

- Le plus gros virement d'un membre vers le compte commun fait le jour de son salaire (de la veille
  à 3 jours après, entre un quart et la totalité de ce salaire) est **le versement de sa paie** :
  revenu du foyer (« Revenus du foyer », source « Versement de la paie »).
- Tout autre virement venant d'un membre n'est pas un revenu :
  - le même montant est sorti d'un compte épargne (relevé importé) 0 à 3 jours avant → **épargne −**
    (retrait d'épargne) ;
  - sinon → **virement interne** (neutre), soldé par sa contrepartie dans le budget perso du membre.
- Ne s'applique qu'aux membres dont le budget perso est connu (le salaire y est), et à partir du
  moment où tous les membres ont un salaire enregistré. L'argent d'un membre sans budget perso
  reste un revenu du foyer.
- Les lignes classées à la main ne sont pas modifiées (une seule exception : le reclassement unique
  fait à l'introduction de la règle, à la demande des utilisateurs).

## Salaires

- Les salaires sont versés en fin de mois, parfois en retard. Un salaire couvre les dépenses du mois
  **pour lequel il est versé** : reçu du 11 à la fin du mois M → mois M ; reçu du 1er au 10 du mois M
  → mois **M−1** (paie arrivée en retard). Concerne la catégorie Salaire (Perso) et « Revenus du foyer »
  (budget commun), dans l'affichage « Mois », l'année et le Total. Les dépenses restent dans leur mois.
  Une ligne comptée dans un autre mois que sa date reste dans la liste de son mois, avec le badge
  « ← compté en … ».
- **En attendant la paie** (mois en cours seulement) : tant que le salaire du mois n'est pas arrivé, le
  « Reste » compte à sa place celui du mois précédent, source par source (employeur, ou membre qui
  verse sa paie), marqué « estimé ». Les revenus affichés, l'« Épargné » et le Total ne comptent que
  les vrais salaires.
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
