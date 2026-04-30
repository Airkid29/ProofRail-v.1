import "../src/styles/globals.css";
import { SessionProvider } from "next-auth/react";
import Navbar from "../src/components/Navbar";
import { AppProvider } from "../src/contexts/AppContext";

export default function App({ Component, pageProps: { session, ...pageProps } }) {
  return (
    <SessionProvider session={session}>
      <AppProvider>
        <Navbar />
        <Component {...pageProps} />
      </AppProvider>
    </SessionProvider>
  );
}