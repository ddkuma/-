<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

$data = json_decode(file_get_contents("php://input"));

if (!empty($data->competitor_id) && !empty($data->judge_id) && $data->score !== "") {
    try {
        // 插入或更新评分
        $query = "INSERT INTO scores (competitor_id, judge_id, score, submitted_at) 
                  VALUES (:competitor_id, :judge_id, :score, NOW())
                  ON DUPLICATE KEY UPDATE 
                  score = :score, submitted_at = NOW()";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':competitor_id', $data->competitor_id);
        $stmt->bindParam(':judge_id', $data->judge_id);
        $stmt->bindParam(':score', $data->score);
        
        if ($stmt->execute()) {
            echo json_encode(array(
                "success" => true,
                "message" => "分数提交成功"
            ));
        } else {
            echo json_encode(array(
                "success" => false,
                "message" => "分数提交失败"
            ));
        }
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "服务器错误: " . $e->getMessage()
        ));
    }
} else {
    echo json_encode(array(
        "success" => false,
        "message" => "请提供完整的评分信息"
    ));
}
?>