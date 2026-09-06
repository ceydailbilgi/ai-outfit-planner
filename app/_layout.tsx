import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Kıyafet Ekle',
        }}
      />
      <Tabs.Screen
        name="closet"
        options={{
          title: 'Gardırobum',
        }}
      />
    </Tabs>
  );
}