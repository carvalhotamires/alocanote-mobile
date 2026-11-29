import React from 'react';
import {
  Text,
  View,
  Pressable,
  Image,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Ionicons,
  Feather,
  MaterialCommunityIcons,
} from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { AppStackParamList } from '../../types/navigation';
import { dataCy } from '../../utils/dataCy';
import { styles } from './Home.styles';

type HomeNavProp = NativeStackNavigationProp<AppStackParamList>;

interface HomeProps {
  navigation?: HomeNavProp;
}

export function Home({ navigation: propNavigation }: HomeProps) {
  const hookNavigation = useNavigation<HomeNavProp>();
  const navigation = propNavigation || hookNavigation;
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const primeiroNome = user?.name ? user.name.trim().split(' ')[0] : 'Colaborador';
  const isAdmin = user?.role === 'ADMINISTRADOR';

  const handleOpenNotebooks = () => {
    navigation.navigate('MainTabs', { screen: 'Notebooks' });
  };

  const handleOpenReservas = () => {
    navigation.navigate('MainTabs', { screen: 'MinhasReservas' });
  };

  const handleOpenPerfil = () => {
    navigation.navigate('Perfil');
  };

  const handleOpenUsuarios = () => {
    navigation.navigate('Usuarios');
  };

  return (
    <View style={styles.container} {...dataCy('painel-principal')}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: isDesktop ? 40 : 36 },
        ]}
        horizontal={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        alwaysBounceHorizontal={false}
        overScrollMode="never"
        directionalLockEnabled
      >
        {/* Cabeçalho Curvo Roxo */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top + 14, 24) }]}>
          <View style={styles.headerTop}>
            <View style={styles.greetingContainer}>
              <Text style={styles.greetingTitle}>Olá,</Text>
              <Text style={styles.greetingName}>{primeiroNome}!</Text>
            </View>

            <Pressable
              style={styles.avatarBorder}
              onPress={handleOpenPerfil}
            >
              <Image
                source={{
                  uri:
                    user?.profilePictureUrl ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
                }}
                style={styles.avatarImage}
              />
            </Pressable>
          </View>
        </View>

        {/* Lista de Ações / Cards */}
        <View style={[styles.cardsContainer, isDesktop && styles.cardsContainerDesktop]}>
          {/* Card Especial Admin: Gestão de Usuários */}
          {isAdmin && (
            <Pressable
              style={({ pressed }) => [
                styles.card,
                isDesktop && styles.cardDesktop,
                pressed && { opacity: 0.85 },
              ]}
              onPress={handleOpenUsuarios}
            >
              <LinearGradient
                colors={['#7E22CE', '#9333EA']}
                style={styles.cardIconBox}
              >
                <Feather name="users" size={30} color="#FFFFFF" />
              </LinearGradient>

              <View style={styles.cardTextBox}>
                <Text style={styles.cardTitle}>Gestão de Usuários</Text>
                <Text style={styles.cardSubtitle}>
                  Controle master: adicione ou remova colaboradores e altere permissões da equipe.
                </Text>
              </View>

              <View style={styles.actionArrowCircle}>
                <Feather name="arrow-right" size={20} color="#FFFFFF" />
              </View>
            </Pressable>
          )}

          {/* Card: Notebooks */}
          <Pressable
            style={({ pressed }) => [
              styles.card,
              isDesktop && styles.cardDesktop,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleOpenNotebooks}
          >
            <LinearGradient
              colors={['#7E22CE', '#9333EA']}
              style={styles.cardIconBox}
            >
              <MaterialCommunityIcons name="laptop" size={32} color="#FFFFFF" />
            </LinearGradient>

            <View style={styles.cardTextBox}>
              <Text style={styles.cardTitle}>Notebooks</Text>
              <Text style={styles.cardSubtitle}>
                {isAdmin
                  ? 'Cadastre novos notebooks, altere estados de manutenção ou remova equipamentos.'
                  : 'Veja os notebooks disponíveis, faça sua reserva e confira as datas e horários.'}
              </Text>
            </View>

            <View style={styles.actionArrowCircle}>
              <Feather name="arrow-right" size={20} color="#FFFFFF" />
            </View>
          </Pressable>

          {/* Card: Meu Perfil */}
          <Pressable
            style={({ pressed }) => [
              styles.card,
              isDesktop && styles.cardDesktop,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleOpenPerfil}
          >
            <LinearGradient
              colors={['#7E22CE', '#9333EA']}
              style={styles.cardIconBox}
            >
              <Feather name="user" size={30} color="#FFFFFF" />
            </LinearGradient>

            <View style={styles.cardTextBox}>
              <Text style={styles.cardTitle}>Meu Perfil</Text>
              <Text style={styles.cardSubtitle}>
                Edite sua foto de perfil, atualize seus dados e mantenha seu cadastro em dia.
              </Text>
            </View>

            <View style={styles.actionArrowCircle}>
              <Feather name="arrow-right" size={20} color="#FFFFFF" />
            </View>
          </Pressable>

          {/* Card: Calendário / Reservas */}
          <Pressable
            style={({ pressed }) => [
              styles.card,
              isDesktop && styles.cardDesktop,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleOpenReservas}
          >
            <LinearGradient
              colors={['#7E22CE', '#9333EA']}
              style={styles.cardIconBox}
            >
              <Ionicons name="calendar-outline" size={30} color="#FFFFFF" />
            </LinearGradient>

            <View style={styles.cardTextBox}>
              <Text style={styles.cardTitle}>
                {isAdmin ? 'Gestão de Reservas' : 'Calendário'}
              </Text>
              <Text style={styles.cardSubtitle}>
                {isAdmin
                  ? 'Visualize, libere, cancele ou exclua agendamentos de qualquer colaborador.'
                  : 'Veja os agendamentos feitos, confira quais notebooks já foram reservados e os horários disponíveis.'}
              </Text>
            </View>

            <View style={styles.actionArrowCircle}>
              <Feather name="arrow-right" size={20} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Menu Inferior */}
      <View
        style={[
          styles.bottomNavContainer,
          isDesktop && styles.bottomNavContainerDesktop,
          {
            paddingBottom: isDesktop ? 0 : Math.max(insets.bottom, 8),
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        <View
          style={[
            styles.bottomNavContent,
            isDesktop && styles.bottomNavContentDesktop,
          ]}
        >
          <Pressable
            style={({ pressed }) => [styles.navButton, pressed && { opacity: 0.6 }]}
            onPress={handleOpenPerfil}
          >
            <Feather name="user" size={26} color="#9CA3AF" />
            {isDesktop && <Text style={styles.navLabel}>Perfil</Text>}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.floatingCenterButton,
              isDesktop && styles.floatingCenterButtonDesktop,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleOpenNotebooks}
          >
            <LinearGradient
              colors={['#C084FC', '#7E22CE']}
              style={styles.floatingGradient}
            >
              <MaterialCommunityIcons name="laptop" size={28} color="#FFFFFF" />
            </LinearGradient>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.navButton, pressed && { opacity: 0.6 }]}
            onPress={handleOpenReservas}
          >
            <Ionicons name="calendar-outline" size={26} color="#9CA3AF" />
            {isDesktop && (
              <Text style={styles.navLabel}>
                {isAdmin ? 'Reservas' : 'Calendário'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
