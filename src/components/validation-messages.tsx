import { Text } from "react-native";
import { VALIDATION_MESSAGES } from "@/src/styles/components/style";
import type { ValidationMessagesProps } from "../types/ui";

export default function ValidationMessages(props: ValidationMessagesProps) {
    const { errors } = props;
    if (!errors) {
        return null;
    }

    return <Text style={VALIDATION_MESSAGES.error}>{errors.join("\n")}</Text>;
}
