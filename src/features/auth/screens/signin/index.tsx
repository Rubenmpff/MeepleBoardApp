import { media, useThemeScheme } from "@/src/ui/theme";
import { useEffect, useState } from "react";
import { Glyph } from "@/src/ui/components";
import { BackHandler, Switch, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AUTH_COLORS as AUTH } from "../../styles/authTheme";
import { UI_STYLES } from "@/src/styles/uiStyles";
import AuthLayout from "../../components/AuthLayout";
import AuthField from "../../components/AuthField";
import AuthMessage from "../../components/AuthMessage";
import AuthButton from "../../components/AuthButton";
import { AUTH_STYLES as styles } from "../../styles/authStyles";
import { useSignIn } from "../../hooks/useSignIn";

const COLORS = { ...AUTH, textMuted: AUTH.muted, onBackground: AUTH.text, border: AUTH.border, onPrimary: AUTH.onPrimary, success: AUTH.primary };

export default function SignInScreen() {
  useThemeScheme();
  const router = useRouter();

  const { t } =
    useTranslation("auth");

  const {
    cancel,
    openRegistration,
    email,
    setEmail,
    password,
    setPassword,
    rememberMe,
    setRememberMe,
    loading,
    errorMessage,
    handleLogin,
    showResend,
    handleResendConfirmation,
    resendLoading,
    resendCooldown,
  } = useSignIn();

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  useEffect(() => {
    function handleBack() {
      cancel();

      return true;
    }

    const subscription =
      BackHandler.addEventListener(
        "hardwareBackPress",
        handleBack
      );

    return () => {
      subscription.remove();
    };
  }, [cancel]);

  function renderResendBlock() {
    let message = t(
      "signIn.resend.action"
    );

    if (resendLoading) {
      message = t(
        "signIn.resend.sending"
      );
    } else if (
      resendCooldown > 0
    ) {
      message = t(
        "signIn.resend.wait",
        {
          seconds:
            resendCooldown,
        }
      );
    }

    return (
      <AuthButton variant="secondary" title={message} onPress={handleResendConfirmation} loading={resendLoading} disabled={resendLoading || resendCooldown > 0} accessibilityLabel={t("signIn.resend.accessibility")} />
    );
  }

  return (
    <AuthLayout title={t("visual.signInTitle")} subtitle={t("visual.signInSubtitle")} onBack={cancel} cancelForm={!!email || !!password || rememberMe || loading || resendLoading} backAccessibilityLabel={t(
        "signIn.backAccessibility"
      )}>

      <AuthField label={t(
        "signIn.email"
      )}
        placeholder={t(
          "signIn.email"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoComplete="email" />

      <AuthField label={t(
        "signIn.password"
      )}
        placeholder={t(
          "signIn.password"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        secureTextEntry={
          !showPassword
        }
        value={password}
        onChangeText={
          setPassword
        }
        autoCapitalize="none"
        textContentType="password"
        autoComplete="password">
        <TouchableOpacity
          onPress={() =>
            setShowPassword(
              (current) =>
                !current
            )
          }
          style={styles.eyeIcon}
          accessibilityRole="button"
          accessibilityLabel={t(
            showPassword
              ? "signIn.hidePassword"
              : "signIn.showPassword"
          )}
        >
          <Glyph
            name={
              showPassword
                ? "eye-off-outline"
                : "eye-outline"
            }
            size={20}
            color={
              COLORS.onBackground
            }
          />
        </TouchableOpacity>
      </AuthField>

      <TouchableOpacity
        style={UI_STYLES.control} onPress={() =>
          router.push(
            "/forgot-password"
          )
        }
        accessibilityRole="button"
      >
        <Text
          style={
            styles.forgotPassword
          }
        >
          {t(
            "signIn.forgotPassword"
          )}
        </Text>
      </TouchableOpacity>

      <View
        style={
          styles.rememberContainer
        }
      >
        {/* The label toggles too; the switch carries the accessible control. */}
        <Text
          style={
            styles.rememberText
          }
          onPress={() => setRememberMe(value => !value)}
          accessible={false}
          suppressHighlighting
        >
          {t(
            "signIn.rememberMe"
          )}
        </Text>

        <Switch hitSlop={8} ios_backgroundColor={AUTH.switchOff} accessibilityState={{ checked: rememberMe }}
          accessibilityLabel={t("signIn.rememberMe")} value={rememberMe}
          onValueChange={
            setRememberMe
          }
          thumbColor={media.on}
          trackColor={{
            false:
              AUTH.switchOff,
            true:
              COLORS.primary,
          }}
        />
      </View>

      {!!errorMessage &&
        typeof errorMessage ===
        "string" && (
          <AuthMessage>{errorMessage}</AuthMessage>
        )}

      {showResend &&
        renderResendBlock()}

      <AuthButton title={t("signIn.button")} onPress={handleLogin} loading={loading} accessibilityLabel={t(
        "signIn.button"
      )} />
      <TouchableOpacity style={UI_STYLES.control} onPress={openRegistration} accessibilityRole="button" accessibilityLabel={t("signIn.createAccount")} disabled={loading || resendLoading} accessibilityState={{ disabled: loading || resendLoading }}>
        <Text style={styles.alreadyText}>{t("signIn.noAccount")}<Text style={styles.loginLink}>{t("signIn.createAccount")}</Text></Text>
      </TouchableOpacity>
    </AuthLayout>
  );
}
