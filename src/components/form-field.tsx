import { Text, View } from "react-native";
import { FORM_FIELD } from "@/src/styles/components/style";
import ValidationMessages from "./validation-messages";
import type { FormFieldProps } from "../types/form";

export default function FormField(props: FormFieldProps) {
    const { children, errors, horizontal, label, labelStyle } = props;
    const { field, horizontal: baseHorizontal, label: baseLabel } = FORM_FIELD;

    return (
        <View style={[field, horizontal && baseHorizontal]}>
            <Text style={[baseLabel, labelStyle]}>{label}</Text>
            {children}
            <ValidationMessages errors={errors} />
        </View>
    );
}
