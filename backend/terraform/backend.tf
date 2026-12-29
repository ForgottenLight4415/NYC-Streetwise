resource "kubernetes_deployment_v1" "backend" {
  metadata {
    name      = "backend"
    namespace = kubernetes_namespace_v1.streetwise.metadata[0].name
  }
  spec {
    replicas = 1
    selector {
      match_labels = {
        app = "backend"
      }
    }
    template {
      metadata {
        labels = {
          app = "backend"
        }
      }
      spec {
        container {
          name  = "backend"
          image = "streetwise-backend:v2"
          port {
            container_port = 3001
          }
          env_from {
            secret_ref {
              name = "backend-env"
            }
          }
          env {
            name  = "MONGODB_URI"
            value = "mongodb://mongo:27017"
          }
          env {
            name  = "OLLAMA_ENDPOINT"
            value = "http://host.docker.internal:11434/api/generate"
          }
          env {
            name  = "LMSTUDIO_ENDPOINT"
            value = "http://host.docker.internal:1234/v1/chat/completions"
          }
          readiness_probe {
            http_get {
              path = "/health"
              port = 3001
            }
            period_seconds = 5
          }
          liveness_probe {
            http_get {
              path = "/health"
              port = 3001
            }
            initial_delay_seconds = 10
            period_seconds        = 10
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "backend" {
  metadata {
    name      = "backend"
    namespace = kubernetes_namespace_v1.streetwise.metadata[0].name
  }
  spec {
    selector = {
      app = "backend"
    }
    port {
      port        = 3001
      target_port = 3001
    }
  }
}