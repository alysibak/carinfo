/**
 * Putting CarInfo on a phone (pages/InstallApp.tsx). A button's or a menu
 * item's name is as a phone set to French shows it: Safari's « Sur l’écran
 * d’accueil », Chrome's « Installer l’application ».
 */
const fr: Record<string, string> = {
  'Put CarInfo on your phone': 'Mettre CarInfo sur votre téléphone',
  'On your home screen it opens like an app. No app store.':
    'Sur votre écran d’accueil, il s’ouvre comme une app. Sans boutique d’applications.',
  'Add CarInfo to your home screen and it opens like an app, full screen, with no app store and no account. The steps for iPhone, Android and computers.':
    'Ajoutez CarInfo à votre écran d’accueil et il s’ouvre comme une app, en plein écran, sans boutique d’applications ni compte. Les étapes pour iPhone, Android et ordinateur.',
  'Add it to your home screen and it opens like an app: full screen, in one tap. No app store, no account, nothing to update.':
    'Ajoutez-le à votre écran d’accueil et il s’ouvre comme une app : en plein écran, d’une seule touche. Sans boutique d’applications, sans compte, rien à mettre à jour.',
  'Free · No app store · No account': 'Gratuit · Sans boutique d’applications · Sans compte',
  Install: 'Installer',
  Installed: 'Installé',
  Menu: 'Menu',
  'You are using CarInfo from your home screen.':
    'Vous utilisez CarInfo depuis votre écran d’accueil.',
  'Installed. CarInfo is on your home screen, or with your apps.':
    'Installé. CarInfo est sur votre écran d’accueil, ou avec vos apps.',
  'Not installed. The steps below do the same, any time.':
    'Non installé. Les étapes ci-dessous font la même chose, en tout temps.',
  'Open it on your phone': 'Ouvrez-le sur votre téléphone',
  'A code that opens this page on your phone': 'Un code qui ouvre cette page sur votre téléphone',
  'Point your phone’s camera at the code. This page opens there, with the steps for that phone.':
    'Pointez la caméra de votre téléphone vers le code. Cette page s’y ouvre, avec les étapes pour ce téléphone.',
  'Or install it on this computer': 'Ou installez-le sur cet ordinateur',
  'Steps for every phone and computer': 'Les étapes pour chaque téléphone et ordinateur',
  'Steps for other phones and computers': 'Les étapes pour les autres téléphones et ordinateurs',
  'To remove it, press and hold the icon and remove it, as you would any app.':
    'Pour le retirer, maintenez le doigt sur l’icône et retirez-le, comme toute app.',

  // iPhone and iPad
  'iPhone or iPad, in Safari': 'iPhone ou iPad, dans Safari',
  'Tap <2>Share</2>: in the toolbar, or under <1>⋯</1> beside the address bar.':
    'Touchez <2>Partager</2> : dans la barre d’outils, ou sous <1>⋯</1> à côté de la barre d’adresse.',
  'Scroll down and tap <0>Add to Home Screen</0>.':
    'Faites défiler vers le bas et touchez <0>Sur l’écran d’accueil</0>.',
  'Leave <0>Open as Web App</0> on if it is shown, then tap <0>Add</0>.':
    'Laissez <0>Ouvrir comme web app</0> activé s’il s’affiche, puis touchez <0>Ajouter</0>.',
  'iPhone or iPad, in Chrome, Edge or Firefox': 'iPhone ou iPad, dans Chrome, Edge ou Firefox',
  'Tap <2>Share</2>: in Chrome, at the right of the address bar; in Edge or Firefox, in the menu.':
    'Touchez <2>Partager</2> : dans Chrome, à droite de la barre d’adresse; dans Edge ou Firefox, dans le menu.',
  'Tap <0>Add to Home Screen</0>, then <0>Add</0>.':
    'Touchez <0>Sur l’écran d’accueil</0>, puis <0>Ajouter</0>.',
  'Not offered? Open this page in Safari and follow its steps.':
    'L’option n’y est pas? Ouvrez cette page dans Safari et suivez ses étapes.',

  // An app's own browser
  'Open this page in your browser first': 'Ouvrez d’abord cette page dans votre navigateur',
  'Open the app’s menu, often <1>⋯</1> at a top corner.':
    'Ouvrez le menu de l’app, souvent <1>⋯</1> dans un coin du haut.',
  'Choose <0>Open in browser</0>, or <0>Open in Safari</0>.':
    'Choisissez <0>Ouvrir dans le navigateur</0> ou <0>Ouvrir dans Safari</0>.',
  'This page then shows the steps for that browser.':
    'Cette page affiche alors les étapes pour ce navigateur.',
  'Apps such as Instagram and Facebook open links in a browser of their own, which can’t add CarInfo to your home screen.':
    'Des apps comme Instagram et Facebook ouvrent les liens dans leur propre navigateur, qui ne peut pas ajouter CarInfo à votre écran d’accueil.',

  // Android
  'Android, in Chrome': 'Android, dans Chrome',
  'Tap <1>⋮</1> at the top right.': 'Touchez <1>⋮</1> en haut à droite.',
  'Tap <0>Add to Home screen</0> or <0>Install app</0>.':
    'Touchez <0>Ajouter à l’écran d’accueil</0> ou <0>Installer l’application</0>.',
  'Tap <0>Install</0>.': 'Touchez <0>Installer</0>.',
  'If Chrome offers to install CarInfo at the bottom of the screen, that does the same.':
    'Si Chrome propose d’installer CarInfo au bas de l’écran, cela revient au même.',
  'Android, in Samsung Internet': 'Android, dans Samsung Internet',
  'Tap <1>≡</1> at the bottom right.': 'Touchez <1>≡</1> en bas à droite.',
  'Tap <0>Add page to</0>, then <0>Home screen</0>.':
    'Touchez <0>Ajouter la page à</0>, puis <0>Écran d’accueil</0>.',
  'Tap <0>Add</0>.': 'Touchez <0>Ajouter</0>.',
  'If an install icon shows in the address bar, tapping it does the same.':
    'Si une icône d’installation s’affiche dans la barre d’adresse, la toucher revient au même.',
  'Android, in another browser': 'Android, dans un autre navigateur',
  'Open the browser’s menu: <1>⋮</1> or <1>≡</1>.':
    'Ouvrez le menu du navigateur : <1>⋮</1> ou <1>≡</1>.',
  'Tap <0>Install</0> or <0>Add to Home screen</0>.':
    'Touchez <0>Installer</0> ou <0>Ajouter à l’écran d’accueil</0>.',
  'Neither there? Open this page in Chrome and follow its steps.':
    'Ni l’un ni l’autre? Ouvrez cette page dans Chrome et suivez ses étapes.',

  // Computers
  'Computer, in Chrome or Edge': 'Ordinateur, dans Chrome ou Edge',
  'Click the install icon at the right of the address bar.':
    'Cliquez sur l’icône d’installation à droite de la barre d’adresse.',
  'Click <0>Install</0>.': 'Cliquez sur <0>Installer</0>.',
  'No icon? In Chrome, open <1>⋮</1>, then <0>Cast, save, and share</0>, then <0>Install page as app</0>. In Edge, open <1>⋯</1>, then <0>Apps</0>, then <0>Install this site as an app</0>.':
    'Pas d’icône? Dans Chrome, ouvrez <1>⋮</1>, puis <0>Caster, enregistrer et partager</0>, puis <0>Installer la page en tant qu’application</0>. Dans Edge, ouvrez <1>⋯</1>, puis <0>Applications</0>, puis <0>Installer ce site en tant qu’application</0>.',
  'Mac, in Safari': 'Mac, dans Safari',
  'Choose <0>File</0>, then <0>Add to Dock</0>.':
    'Choisissez <0>Fichier</0>, puis <0>Ajouter au Dock</0>.',
  'Click <0>Add</0>.': 'Cliquez sur <0>Ajouter</0>.',
  'CarInfo then opens from the Dock, in a window of its own.':
    'CarInfo s’ouvre alors depuis le Dock, dans sa propre fenêtre.',
  'Computer, in another browser': 'Ordinateur, dans un autre navigateur',
  'Open CarInfo in Chrome or Edge, or in Safari on a Mac, and follow its steps below.':
    'Ouvrez CarInfo dans Chrome ou Edge, ou dans Safari sur un Mac, et suivez ses étapes ci-dessous.',
  'Or bookmark it: everything works the same in the browser.':
    'Ou ajoutez-le à vos favoris : tout fonctionne de la même façon dans le navigateur.',

  // What you get
  'What you get': 'Ce que vous obtenez',
  'One tap from your home screen': 'À une touche de votre écran d’accueil',
  'CarInfo opens full screen, like any app, without the browser’s bars around it.':
    'CarInfo s’ouvre en plein écran, comme toute app, sans les barres du navigateur autour.',
  'A VIN scanner that works with no signal': 'Un lecteur de NIV qui fonctionne sans réseau',
  'Once you have opened the VIN page, its camera reads a VIN with no signal, as on a dealer’s lot, and looks it up when you are back online.':
    'Une fois la page NIV ouverte, sa caméra lit un NIV sans réseau, comme dans la cour d’un concessionnaire, et le recherche dès que vous êtes de nouveau en ligne.',
  'Saved cars, offline': 'Véhicules enregistrés, hors ligne',
  'The cars saved in your garage open with no signal, as they were last loaded.':
    'Les véhicules enregistrés dans votre garage s’ouvrent sans réseau, tels qu’ils ont été chargés la dernière fois.',
  'Shortcuts on the icon': 'Raccourcis sur l’icône',
  'On Android, press and hold the icon to go straight to the VIN scanner, search, the latest recalls or your garage.':
    'Sur Android, maintenez le doigt sur l’icône pour aller directement au lecteur de NIV, à la recherche, aux derniers rappels ou à votre garage.',
  'Nothing to download or update': 'Rien à télécharger ni à mettre à jour',
  'No app store and no account. It is the website itself, so it is always the latest version.':
    'Ni boutique d’applications ni compte. C’est le site lui-même, donc toujours la dernière version.',
};

export default fr;
