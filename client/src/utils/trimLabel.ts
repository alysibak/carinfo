// The labels live with the server's, which titles the same cars for search
// engines and link previews. Those with words in them, not only the maker's
// names, are said here in the reader's language.
import * as shared from '@carinfo/shared/vehicle-labels';
import { wording } from '../i18n/wording';

export {
  displayModelFamilyLabel,
  displayModelLabel,
  displayVehicleTitle,
} from '@carinfo/shared/vehicle-labels';

type First<F extends (...args: never[]) => unknown> = Parameters<F>[0];

/** "6-Speed Automatic", "CVT". */
export const formatTransmissionLabel = (gearbox: First<typeof shared.formatTransmissionLabel>) =>
  shared.formatTransmissionLabel(gearbox, wording);

/** "19-inch wheels", "Mud-terrain tires". */
export const displayConfigNotes = (car: First<typeof shared.displayConfigNotes>) =>
  shared.displayConfigNotes(car, wording);

/** The trim EPA wrote into a name: "Limited & XSE", "4-door". */
export const displayNameTrim = (car: First<typeof shared.displayNameTrim>) =>
  shared.displayNameTrim(car, wording);

/** A maker's trim, or which van it is: "Passenger". */
export const displayTrimLabel = (car: First<typeof shared.displayTrimLabel>) =>
  shared.displayTrimLabel(car, wording);

/** A version's line under its model: its trim, or its gearbox. */
export const displayListingSubtitle = (car: First<typeof shared.displayListingSubtitle>) =>
  shared.displayListingSubtitle(car, wording);

/** The line under a card or page title: wheels and tires, then the trims, else the gearbox. */
export const displayConfigSubtitle = (car: First<typeof shared.displayConfigSubtitle>) =>
  shared.displayConfigSubtitle(car, wording);
