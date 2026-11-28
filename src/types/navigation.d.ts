export type AuthStackParamList = {
  Login: { email?: string; successMessage?: string; resetSuccess?: string } | undefined;
  Cadastro: undefined;
  EsqueciSenha: { email?: string; oobCode?: string; mode?: string } | undefined;
  VerificarEmail: {
    email: string;
    password?: string;
    verificationEmailSent?: boolean;
  };
};

export type AppTabParamList = {
  Notebooks: undefined;
  MinhasReservas: undefined;
};

export type AppStackParamList = {
  Home: undefined;
  MainTabs: { screen?: keyof AppTabParamList } | undefined;
  Notebooks: undefined;
  MinhasReservas: undefined;
  NovaReserva: { notebookId?: number } | undefined;
  Calendario: undefined;
  Perfil: undefined;
  DetalhesReserva?: { reservationId: number };
  Usuarios: undefined;
};

export type RootStackParamList = AuthStackParamList & AppStackParamList & {
  App: undefined;
  Auth: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
