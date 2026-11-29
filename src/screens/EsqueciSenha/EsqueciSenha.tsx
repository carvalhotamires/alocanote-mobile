import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/api';
import { AuthStackParamList } from '../../types/navigation';
import { PrimaryButton } from '../../components/PrimaryButton/PrimaryButton';
import { FeedbackBanner, FeedbackState } from '../../components/FeedbackBanner/FeedbackBanner';
import { styles } from './EsqueciSenha.styles';

type EsqueciSenhaNavProp = NativeStackNavigationProp<AuthStackParamList, 'EsqueciSenha'>;
type EsqueciSenhaRouteProp = RouteProp<AuthStackParamList, 'EsqueciSenha'>;

type ResetStage = 'solicitar' | 'aguardando' | 'validando' | 'redefinir';

const RESEND_COOLDOWN_SECONDS = 60;

function readWebActionParams(): { oobCode: string; mode: string } {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location?.search) {
    return { oobCode: '', mode: '' };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      oobCode: params.get('oobCode')?.trim() || '',
      mode: params.get('mode')?.trim() || '',
    };
  } catch {
    return { oobCode: '', mode: '' };
  }
}

function clearWebActionQueryParams(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.history?.replaceState) {
    return;
  }
  try {
    if (window.location.search.includes('oobCode=')) {
      window.history.replaceState({}, document.title, window.location.pathname || '/redefinir-senha');
    }
  } catch {
    // Ignora falha ao limpar parâmetros da barra de endereço
  }
}

export function EsqueciSenha() {
  const navigation = useNavigation<EsqueciSenhaNavProp>();
  const route = useRoute<EsqueciSenhaRouteProp>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const webParams = readWebActionParams();
  const incomingCode = route.params?.oobCode?.trim() || webParams.oobCode;
  const incomingMode = route.params?.mode?.trim() || webParams.mode;

  const [stage, setStage] = useState<ResetStage>(incomingCode ? 'validando' : 'solicitar');
  const [email, setEmail] = useState(route.params?.email?.trim().toLowerCase() || '');
  const [verifiedCode, setVerifiedCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState | null>(() => {
    if (!authService.isFirebaseConfigured()) {
      return {
        type: 'warning',
        title: 'Configuração pendente',
        message:
          'O envio de redefinição de senha depende das variáveis EXPO_PUBLIC_FIREBASE_* configuradas no ambiente.',
      };
    }
    return null;
  });

  const lastProcessedCodeRef = useRef<string>('');

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // A tela "Criar nova senha" só é desbloqueada mediante validação real do link (oobCode) recebido por e-mail
  useEffect(() => {
    if (!incomingCode || incomingCode === lastProcessedCodeRef.current) {
      return;
    }

    lastProcessedCodeRef.current = incomingCode;
    let isMounted = true;

    const validateActionLink = async () => {
      setStage('validando');
      setFeedback(null);
      setVerifiedCode('');
      clearWebActionQueryParams();

      if (incomingMode === 'verifyEmail') {
        try {
          await authService.applyEmailVerificationCode(incomingCode);
          if (!isMounted) return;
          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'Login',
                params: {
                  email: email.trim().toLowerCase() || undefined,
                  successMessage: 'Seu e-mail foi confirmado com sucesso! Faça login para continuar.',
                },
              },
            ],
          });
        } catch (error) {
          if (!isMounted) return;
          setStage('solicitar');
          setFeedback({
            type: 'error',
            title: 'Link de verificação inválido',
            message: getApiErrorMessage(
              error,
              'Este link de verificação expirou ou já foi utilizado. Solicite um novo e-mail.'
            ),
          });
        }
        return;
      }

      try {
        const result = await authService.verifyPasswordResetCode(incomingCode);
        if (!isMounted) return;

        setVerifiedCode(result.code);
        setEmail(result.email);
        setStage('redefinir');
        setFeedback({
          type: 'success',
          title: 'Link confirmado',
          message: 'Seu acesso à redefinição foi liberado. Defina sua nova senha abaixo.',
        });
      } catch (error) {
        if (!isMounted) return;
        setVerifiedCode('');
        setStage('solicitar');
        setFeedback({
          type: 'error',
          title: 'Link inválido ou expirado',
          message: getApiErrorMessage(
            error,
            'Este link de redefinição é inválido ou expirou. Informe seu e-mail para solicitar um novo link.'
          ),
        });
      }
    };

    validateActionLink();

    return () => {
      isMounted = false;
    };
  }, [incomingCode, incomingMode, navigation]);

  const validateEmail = (value: string): string | null => {
    const emailLimpo = value.trim().toLowerCase();
    if (!emailLimpo) {
      setFeedback({
        type: 'warning',
        title: 'Campo obrigatório',
        message: 'Informe o e-mail cadastrado na sua conta.',
      });
      return null;
    }
    if (!emailLimpo.includes('@') || !emailLimpo.includes('.')) {
      setFeedback({
        type: 'warning',
        title: 'E-mail inválido',
        message: 'Digite um endereço de e-mail válido para continuar.',
      });
      return null;
    }
    return emailLimpo;
  };

  const handleSendResetEmail = async () => {
    setFeedback(null);
    const emailLimpo = validateEmail(email);
    if (!emailLimpo || cooldown > 0 || isSendingEmail) {
      return;
    }

    setIsSendingEmail(true);

    try {
      await authService.requestPasswordReset(emailLimpo);
      setEmail(emailLimpo);
      setVerifiedCode('');
      setStage('aguardando');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setFeedback({
        type: 'success',
        title: 'E-mail enviado',
        message:
          'Enviamos o link de redefinição para o seu e-mail. Acesse esse link na sua caixa de entrada ou pasta de spam para liberar a nova senha.',
      });
    } catch (error) {
      console.error('Erro ao solicitar redefinição de senha:', error);
      setFeedback({
        type: 'error',
        title: 'Não foi possível enviar',
        message: getApiErrorMessage(
          error,
          'Não foi possível enviar o e-mail de redefinição. Tente novamente.'
        ),
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleConfirmNewPassword = async () => {
    setFeedback(null);

    if (!verifiedCode) {
      setStage('solicitar');
      setFeedback({
        type: 'warning',
        title: 'Acesso bloqueado',
        message: 'Acesse o link enviado para o seu e-mail antes de criar uma nova senha.',
      });
      return;
    }

    const senhaLimpa = newPassword.trim();
    const confirmarLimpa = confirmNewPassword.trim();

    if (!senhaLimpa || !confirmarLimpa) {
      setFeedback({
        type: 'warning',
        title: 'Campos obrigatórios',
        message: 'Preencha a nova senha e a confirmação da nova senha.',
      });
      return;
    }

    if (senhaLimpa.length < 6) {
      setFeedback({
        type: 'warning',
        title: 'Senha muito curta',
        message: 'A nova senha deve ter pelo menos 6 caracteres.',
      });
      return;
    }

    if (senhaLimpa !== confirmarLimpa) {
      setFeedback({
        type: 'warning',
        title: 'Senhas divergentes',
        message: 'A nova senha e a confirmação devem ser iguais.',
      });
      return;
    }

    setIsSavingPassword(true);

    try {
      const result = await authService.confirmPasswordReset({
        codeOrLink: verifiedCode,
        newPassword: senhaLimpa,
      });

      const resolvedEmail = result.email || email.trim().toLowerCase() || undefined;

      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'Login',
            params: {
              email: resolvedEmail,
              successMessage: 'Sua nova senha foi cadastrada com sucesso! Faça login para continuar.',
            },
          },
        ],
      });
    } catch (error) {
      console.error('Erro ao redefinir senha:', error);
      setFeedback({
        type: 'error',
        title: 'Erro ao definir nova senha',
        message: getApiErrorMessage(
          error,
          'Não foi possível cadastrar a nova senha. Solicite um novo link de redefinição e tente novamente.'
        ),
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login', {
      email: email.trim().toLowerCase() || undefined,
    });
  };

  const handleGoToRequestStage = () => {
    setFeedback(null);
    setVerifiedCode('');
    setStage('solicitar');
  };

  const badgeIcon: keyof typeof Ionicons.glyphMap =
    stage === 'solicitar'
      ? 'key-outline'
      : stage === 'aguardando'
        ? 'mail-unread-outline'
        : stage === 'validando'
          ? 'shield-checkmark-outline'
          : 'lock-open-outline';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screenWrapper, isDesktop && styles.screenWrapperDesktop]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 20, 28),
            paddingBottom: Math.max(insets.bottom + 24, 28),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.contentBox, isDesktop && styles.contentBoxDesktop]}>
          <View style={styles.iconBadge}>
            <Ionicons name={badgeIcon} size={38} color="#4B0082" />
          </View>

          {stage === 'solicitar' && (
            <>
              <Text style={styles.title}>Esqueci minha senha</Text>
              <Text style={styles.subtitle}>
                Informe o e-mail cadastrado na sua conta. Enviaremos um link seguro para liberar a criação de uma nova senha.
              </Text>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>E-mail</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Seu e-mail cadastrado"
                  placeholderTextColor="#7E758C"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (feedback) setFeedback(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
              </View>

              <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <PrimaryButton
                title={
                  cooldown > 0
                    ? `Aguarde (${cooldown}s) para reenviar`
                    : 'Enviar e-mail de redefinição'
                }
                onPress={handleSendResetEmail}
                isLoading={isSendingEmail}
                disabled={cooldown > 0}
              />
            </>
          )}

          {stage === 'aguardando' && (
            <>
              <Text style={styles.title}>Verifique seu e-mail</Text>
              <Text style={styles.subtitle}>
                Para proteger sua conta, a tela de criar nova senha fica bloqueada até você acessar o link enviado para o e-mail abaixo:
              </Text>

              {email.trim() ? (
                <View style={styles.emailPill}>
                  <Text style={styles.emailPillText}>{email.trim().toLowerCase()}</Text>
                </View>
              ) : null}

              <View style={styles.instructionsCard}>
                <View style={styles.instructionsHeader}>
                  <Ionicons name="lock-closed-outline" size={18} color="#4B0082" />
                  <Text style={styles.instructionsTitle}>Tela bloqueada até abrir o link</Text>
                </View>

                <View style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Abra sua caixa de entrada e procure o e-mail de redefinição de senha (confira também{' '}
                    <Text style={styles.stepTextBold}>Spam</Text> ou{' '}
                    <Text style={styles.stepTextBold}>Lixo eletrônico</Text>).
                  </Text>
                </View>

                <View style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Clique no <Text style={styles.stepTextBold}>link enviado no e-mail</Text> para validar sua solicitação e liberar a tela de{' '}
                    <Text style={styles.stepTextBold}>Criar nova senha</Text>.
                  </Text>
                </View>

                <View style={[styles.stepRow, styles.stepRowLast]}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Depois de cadastrar sua nova senha pelo link, volte para o{' '}
                    <Text style={styles.stepTextBold}>Login</Text> e acesse sua conta normalmente.
                  </Text>
                </View>
              </View>

              <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <PrimaryButton
                title={
                  cooldown > 0
                    ? `Reenviar e-mail (${cooldown}s)`
                    : 'Reenviar e-mail de redefinição'
                }
                variant="outline"
                onPress={handleSendResetEmail}
                isLoading={isSendingEmail}
                disabled={cooldown > 0}
                style={styles.secondaryButton}
              />

              <Pressable
                onPress={handleGoToRequestStage}
                style={({ pressed }) => [
                  styles.switchStagePressable,
                  pressed && styles.switchStagePressed,
                ]}
              >
                <Text style={styles.switchStageText}>Alterar e-mail informado</Text>
              </Pressable>
            </>
          )}

          {stage === 'validando' && (
            <>
              <Text style={styles.title}>Validando link</Text>
              <View style={styles.validatingBox}>
                <ActivityIndicator size="large" color="#4B0082" />
                <Text style={styles.validatingText}>
                  Confirmando o link recebido por e-mail para liberar a criação da nova senha...
                </Text>
              </View>
            </>
          )}

          {stage === 'redefinir' && verifiedCode !== '' && (
            <>
              <Text style={styles.title}>Criar nova senha</Text>
              <Text style={styles.subtitle}>
                Link validado com sucesso! Cadastre abaixo a nova senha para sua conta.
              </Text>

              {email.trim() ? (
                <View style={styles.emailPill}>
                  <Text style={styles.emailPillText}>{email.trim().toLowerCase()}</Text>
                </View>
              ) : null}

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>Nova senha</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Mínimo de 6 caracteres"
                    placeholderTextColor="#7E758C"
                    value={newPassword}
                    onChangeText={(text) => {
                      setNewPassword(text);
                      if (feedback) setFeedback(null);
                    }}
                    secureTextEntry={!showNewPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable
                    onPress={() => setShowNewPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color="#4B0082"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>Confirmar nova senha</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Repita a nova senha"
                    placeholderTextColor="#7E758C"
                    value={confirmNewPassword}
                    onChangeText={(text) => {
                      setConfirmNewPassword(text);
                      if (feedback) setFeedback(null);
                    }}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color="#4B0082"
                    />
                  </Pressable>
                </View>
              </View>

              <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <PrimaryButton
                title="Salvar nova senha"
                onPress={handleConfirmNewPassword}
                isLoading={isSavingPassword}
              />
            </>
          )}

          <Pressable
            onPress={handleBackToLogin}
            style={({ pressed }) => [
              styles.backPressable,
              pressed && styles.backPressablePressed,
            ]}
          >
            <Text style={styles.backText}>Voltar para o Login</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
