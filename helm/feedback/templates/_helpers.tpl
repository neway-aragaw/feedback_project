{{- define "feedback.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/* Release-scoped base name, e.g. "feedback". */}}
{{- define "feedback.fullname" -}}
{{- if contains (include "feedback.name" .) .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name (include "feedback.name" .) | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}

{{- define "feedback.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" }}
app.kubernetes.io/part-of: feedback
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/instance: {{ .Release.Name }}
environment: {{ .Values.environment | quote }}
{{- end -}}

{{/* Selector labels for one component: call with (dict "ctx" . "component" "backend"). */}}
{{- define "feedback.selectorLabels" -}}
app.kubernetes.io/name: {{ include "feedback.name" .ctx }}
app.kubernetes.io/instance: {{ .ctx.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{/* Full image reference: (dict "ctx" . "image" .Values.backend.image). */}}
{{- define "feedback.image" -}}
{{- $reg := .ctx.Values.imageRegistry -}}
{{- if $reg -}}
{{- printf "%s/%s:%s" $reg .image.repository (toString .image.tag) -}}
{{- else -}}
{{- printf "%s:%s" .image.repository (toString .image.tag) -}}
{{- end -}}
{{- end -}}

{{- define "feedback.backendName" -}}{{ include "feedback.fullname" . }}-backend{{- end -}}
{{- define "feedback.frontendName" -}}{{ include "feedback.fullname" . }}-frontend{{- end -}}

{{/* True when the Prometheus Operator CRDs exist (so ServiceMonitor/PrometheusRule can be created). */}}
{{- define "feedback.monitoringOn" -}}
{{- if and .Values.monitoring.enabled (.Capabilities.APIVersions.Has "monitoring.coreos.com/v1") -}}true{{- end -}}
{{- end -}}
