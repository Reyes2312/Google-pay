import { useNavigation } from '@react-navigation/native';

export const useProviderNavigation = () => {
  const navigation = useNavigation();

  const navigateToProviderScreen = (screenName) => {
    console.log(`[useProviderNavigation] Navegando a: ${screenName}`);
    
    try {
      navigation.navigate(screenName);
    } catch (error) {
      console.error(`Error navegando a ${screenName}:`, error);
      
      if (navigation.canGoBack()) {
        navigation.goBack();
        setTimeout(() => {
          navigation.navigate(screenName);
        }, 100);
      }
    }
  };

  return { navigateToProviderScreen };
};