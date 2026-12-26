// App variants. Without APP_VARIANT the configuration is exactly app.json (the production app).
// The EAS "preview" profile sets APP_VARIANT=preview: an independent «MeepleBoard QA» app that can be
// installed next to the production one, with its own identifiers and signing key.
// QA keeps the "meepleboard" scheme because the API builds email links (confirm email, reset password)
// with it, and adds "meepleboard-qa" as its own scheme.
const QA_ID = "com.meepleboard.app.qa";

module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== "preview") return config;
  return {
    ...config,
    name: "MeepleBoard QA",
    scheme: ["meepleboard", "meepleboard-qa"],
    ios: { ...config.ios, bundleIdentifier: QA_ID },
    android: { ...config.android, package: QA_ID },
  };
};
