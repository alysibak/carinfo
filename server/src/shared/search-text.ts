/**
 * The longest search the site reads. The longest anyone types ("seven seat
 * hybrid suv under $40,000 with collision warning") is under a hundred
 * characters. Each word is tried as a make, a model and a misspelling of
 * either, so a pasted page of text held the server for seconds.
 */
export const MAX_SEARCH_TEXT = 200;
