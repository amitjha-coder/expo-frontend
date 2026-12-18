import React, { useState } from "react";
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import SlideUpModal from "@/components/SlideUpModal";
import { COLORS } from "@/constants/colors";

const RELATIONSHIPS = [
  { value: "mother", label: "Mother" },
  { value: "father", label: "Father" },
  { value: "brother", label: "Brother" },
  { value: "wife", label: "Wife" },
  { value: "daughter", label: "Daughter" },
  { value: "son", label: "Son" },
];

const OCCASION_TYPES = [
  { value: "birthday", label: "Birthday" },
  { value: "anniversary", label: "Anniversary" },
  { value: "other", label: "Other" },
];

export default function OccasionSheet({ visible, onClose, onSave }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    relationship_name: "",
    occasion_name: "",
    occasion_title: "",
    event_date: "",
  });
  const [showDatePicker, setShowDatePicker] = useState(false);

  const resetForm = () => {
    setStep(1);
    setFormData({ relationship_name: "", occasion_name: "", occasion_title: "", event_date: "" });
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSave = () => {
    if (!formData.relationship_name || !formData.occasion_name || !formData.occasion_title || !formData.event_date) {
      return; // validate
    }
    onSave(formData);
    resetForm();
  };

  const onDateChange = (event, selectedDate) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, "0");
      const day = String(selectedDate.getDate()).padStart(2, "0");
      setFormData({ ...formData, event_date: `${year}-${month}-${day}` });
    }
  };

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.title}>Who are you celebrating?</Text>
      <View style={styles.grid}>
        {RELATIONSHIPS.map((r) => (
          <TouchableOpacity 
            key={r.value} 
            style={[styles.chip, formData.relationship_name === r.value && styles.chipActive]}
            onPress={() => setFormData({ ...formData, relationship_name: r.value })}
          >
            <Text style={[styles.chipText, formData.relationship_name === r.value && styles.chipTextActive]}>
              {r.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity 
        style={[styles.btn, !formData.relationship_name && styles.btnDisabled]} 
        disabled={!formData.relationship_name}
        onPress={() => setStep(2)}
      >
        <Text style={styles.btnText}>Next</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.title}>What's the occasion?</Text>
      <View style={styles.grid}>
        {OCCASION_TYPES.map((o) => (
          <TouchableOpacity 
            key={o.value} 
            style={[styles.chip, formData.occasion_name === o.value && styles.chipActive]}
            onPress={() => setFormData({ ...formData, occasion_name: o.value })}
          >
            <Text style={[styles.chipText, formData.occasion_name === o.value && styles.chipTextActive]}>
              {o.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      
      <Text style={styles.label}>Occasion Title</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Mom's 50th Birthday"
        value={formData.occasion_title}
        onChangeText={(text) => setFormData({ ...formData, occasion_title: text })}
        maxLength={80}
      />

      <Text style={styles.label}>Event Date</Text>
      <TouchableOpacity style={styles.input} onPress={() => setShowDatePicker(true)}>
        <Text style={{ color: formData.event_date ? '#000' : '#888' }}>
          {formData.event_date ? formData.event_date : 'YYYY-MM-DD'}
        </Text>
      </TouchableOpacity>

      {showDatePicker && (
        <DateTimePicker
          value={formData.event_date ? new Date(formData.event_date) : new Date()}
          mode="date"
          display="default"
          onChange={onDateChange}
        />
      )}

      <View style={styles.row}>
        <TouchableOpacity style={styles.btnOutline} onPress={() => setStep(1)}>
          <Text style={styles.btnOutlineText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.btn, (!formData.occasion_name || !formData.occasion_title || !formData.event_date) && styles.btnDisabled, { flex: 1, marginLeft: 10 }]} 
          disabled={!formData.occasion_name || !formData.occasion_title || !formData.event_date}
          onPress={handleSave}
        >
          <Text style={styles.btnText}>Save Occasion</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SlideUpModal visible={visible} onClose={handleClose}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Add Occasion</Text>
        <TouchableOpacity onPress={handleClose}>
          <Ionicons name="close" size={24} color="#333" />
        </TouchableOpacity>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {step === 1 ? renderStep1() : renderStep2()}
      </ScrollView>
    </SlideUpModal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Figtree', fontWeight: '600',
    color: '#333',
  },
  stepContainer: {
    paddingBottom: 20,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Figtree', fontWeight: '500',
    color: '#333',
    marginBottom: 15,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  chip: {
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EFEAE7',
    backgroundColor: '#FAFAFA',
  },
  chipActive: {
    backgroundColor: '#594340',
    borderColor: '#594340',
  },
  chipText: {
    fontSize: 14,
    fontFamily: 'Figtree', fontWeight: '500',
    color: '#6E5E59',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontFamily: 'Figtree', fontWeight: '600',
  },
  btn: {
    backgroundColor: '#594340',
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisabled: {
    backgroundColor: '#594340',
    opacity: 0.45,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Figtree', fontWeight: '600',
    letterSpacing: 0.6,
  },
  btnOutline: {
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5DDD9',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnOutlineText: {
    color: '#270F05',
    fontSize: 14,
    fontFamily: 'Figtree', fontWeight: '600',
  },
  label: {
    fontSize: 12,
    fontFamily: 'Figtree', fontWeight: '600',
    color: '#6E5E59',
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    borderWidth: 0,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 15 : 13,
    fontSize: Platform.OS === 'ios' ? 16 : 14,
    fontFamily: 'Figtree', fontWeight: '500',
    color: '#270F05',
    backgroundColor: '#FAFAFA',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    marginTop: 20,
  }
});
