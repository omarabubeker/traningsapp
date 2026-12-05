import { useEffect } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { pushEnabled, registerPush } from "./push";

/** Appens rutter som notiser får öppna (servern skickar t.ex. "/coach"). */
const ROUTES = new Set(["/", "/coach", "/plan", "/mal", "/profil", "/lopning", "/gym"]);

/**
 * Inloggad: förnya telefonens pushadress (utan att fråga – frågan ställs under Profil)
 * och öppna rätt skärm när man trycker på en notis.
 */
export function usePushSetup(signedIn: boolean) {
  const last = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (signedIn && pushEnabled()) registerPush(false).catch(() => {});
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn || !last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = last.notification.request.content.data?.url;
    if (typeof url === "string" && ROUTES.has(url)) router.push(url as "/");
    Notifications.clearLastNotificationResponse();
  }, [signedIn, last]);
}
