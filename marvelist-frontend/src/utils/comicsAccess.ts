const COMICS_PREVIEW_EMAILS = ['marvelist.app@gmail.com'];

export const canSeeComics = (email?: string | null) => !!email && COMICS_PREVIEW_EMAILS.includes(email.toLowerCase());
