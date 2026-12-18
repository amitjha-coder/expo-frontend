import React, { useState, useEffect } from "react";
import { Platform, View,
  Text,
  TextInput,
  StyleSheet, } from "react-native";

export default function BillingForm({ user, onChange }) {
  const [form, setForm] = useState({
    country: "India",
    firstName: user?.first_name || "",
    lastName: user?.last_name || "",
    address1: "",
    apartment: "",
    city: "",
    state: "Maharashtra",
    zip: "",
    phone: "",
  });

  useEffect(() => {
    onChange(form);
  }, [form]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Billing address</Text>
      <Text style={styles.subtitle}>
        Enter the address that matches your card or payment method.
      </Text>

      {/* Country */}
      <View style={styles.inputBox}>
        <Text style={styles.label}>Country/Region</Text>
        <Text style={styles.value}>{form.country}</Text>
      </View>

      {/* First + Last */}
      <View style={styles.row}>
        <TextInput
          placeholder="First name"
          value={form.firstName}
          onChangeText={(t) => updateField("firstName", t)}
          style={[styles.input, { flex: 1, marginRight: 8 }]}
        />
        <TextInput
          placeholder="Last name"
          value={form.lastName}
          onChangeText={(t) => updateField("lastName", t)}
          style={[styles.input, { flex: 1 }]}
        />
      </View>

      {/* Address */}
      <TextInput
        placeholder="Address"
        value={form.address1}
        onChangeText={(t) => updateField("address1", t)}
        style={styles.input}
      />

      {/* Apartment */}
      <TextInput
        placeholder="Apartment, suite, etc. (optional)"
        value={form.apartment}
        onChangeText={(t) => updateField("apartment", t)}
        style={styles.input}
      />

      {/* City / State / PIN */}
      <View style={styles.row}>
        <TextInput
          placeholder="City"
          value={form.city}
          onChangeText={(t) => updateField("city", t)}
          style={[styles.input, { flex: 1, marginRight: 8 }]}
        />

        <View style={[styles.input, styles.stateBox]}>
          <Text style={styles.stateText}>{form.state}</Text>
        </View>

        <TextInput
          placeholder="PIN code"
          keyboardType="number-pad"
          maxLength={6}
          value={form.zip}
          onChangeText={(t) => updateField("zip", t)}
          style={[styles.input, { flex: 1, marginLeft: 8 }]}
        />
      </View>

      {/* Phone */}
      <TextInput
        placeholder="Phone (optional)"
        keyboardType="number-pad"
        value={form.phone}
        onChangeText={(t) => updateField("phone", t)}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
  },

  title: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },

  subtitle: {
    fontSize: 13,
    color: "#666",
    marginBottom: 14,
  },

  inputBox: {
    borderWidth: 1,
    borderColor: "#E6E6E6",
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    backgroundColor: "#FAFAFA",
  },

  label: {
    fontSize: 12,
    color: "#666",
  },

  value: {
    fontSize: 14,
    fontWeight: "500",
    marginTop: 4,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },

  input: {
    borderWidth: 1,
    borderColor: "#E6E6E6",
    borderRadius: 12,
    paddingVertical: Platform.OS === 'ios' ? 18 : 14,
    paddingHorizontal: 14,
    fontSize: 14,
    backgroundColor: "#FAFAFA",
  },

  stateBox: {
    justifyContent: "center",
    alignItems: "center",
    flex: 1,
    marginHorizontal: 8,
  },

  stateText: {
    fontSize: 14,
    fontWeight: "500",
  },
});
