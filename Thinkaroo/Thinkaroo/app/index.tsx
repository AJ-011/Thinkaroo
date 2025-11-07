// app/index.tsx
import { Link } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hi Child's Name,</Text>
      <Text style={styles.subtitle}>are you ready for today's adventure?</Text>

      <Link href="/story-selection" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Start Adventure</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
    // ... Paste the styles from our previous WelcomeScreen example here ...
    container: {
        flex: 1,
        backgroundColor: '#e6f2e6',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      },
      title: {
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'center',
      },
      subtitle: {
        fontSize: 20,
        color: '#555',
        textAlign: 'center',
        marginTop: 10,
        marginBottom: 40,
      },
      button: {
        backgroundColor: '#e57373',
        paddingVertical: 15,
        paddingHorizontal: 40,
        borderRadius: 30,
      },
      buttonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
      },
});