import { createContext, useContext } from 'react';

/** Whether a sign-out is under way, for the buttons that start one. False without a `SignOutBoundary`. */
export const SigningOutContext = createContext(false);

/** For a sign-out button outside the kit's shells: draw it busy (`<Button isLoading>`) while this is true. */
export function useIsSigningOut(): boolean {
    return useContext(SigningOutContext);
}
